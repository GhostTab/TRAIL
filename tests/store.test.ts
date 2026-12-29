import {dailyHighlight,trailStops,trailLevels,trailY} from '../src/trailStops.ts'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID as uuid} from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import {migrate,repository,Visit,snapshot,shouldShowWelcome} from '../src/store.ts'
function setup(raw=new DatabaseSync(':memory:')){
 const db={execSync:(s:string)=>raw.exec(s),getFirstSync:(s:string,...a:string[])=>raw.prepare(s).get(...a),getAllSync:(s:string)=>raw.prepare(s).all(),runSync:(s:string,...a:string[])=>raw.prepare(s).run(...a),withTransactionSync:(f:()=>void)=>{raw.exec('BEGIN');try{f();raw.exec('COMMIT')}catch(e){raw.exec('ROLLBACK');throw e}}} as unknown as Parameters<typeof migrate>[0]
 migrate(db);migrate(db);return repository(db)
}
const p={id:uuid(),name:'Fixture',source:'manual',city:'',external:'',lat:null,lon:null}
const a={id:uuid(),name:'test',cover:''}
const v={id:uuid(),title:'',place:p.id,category:'Other',date:'2020-02',end:'',rating:'',companions:'',notes:'',details:{},created:1,updated:1,photos:[] as string[],albums:[a.id]}
test('restart-safe schema, visits, date precision, edit rollback and deletion',()=>{
 const db=setup()
 db.album(a);db.save(v,p);db.save({...v,id:uuid(),date:'1999'},p);db.save({...v,id:uuid(),place:null,date:''})
 assert.equal(db.read().places.length,1)
 assert.equal(db.read().memories.length,3)
 assert.throws(()=>db.save({...v,albums:[uuid()]}))
 assert.equal(db.read().memories.length,3)
 db.save({...v,title:'edited'})
 assert.equal(db.read().memories[0].title,'edited')
 db.drop(a.id);assert.equal(db.read().memories.length,3)
 db.remove(v.id);assert.equal(db.read().places.length,1)
 assert.equal(Visit.safeParse({...v,date:'2023-02-29'}).success,false)
})
test('versioned restore, photo links, duplicate import and missing files',()=>{
 const db=setup(),other=setup(),k=uuid()
 db.album(a);db.save({...v,photos:[k]},p)
 const b=JSON.parse(JSON.stringify({version:1,...db.read(),files:{[k]:'AQID'}}))
 assert.throws(()=>other.restore({...b,files:{}}))
 assert.equal(other.read().places.length,0)
 other.restore(b);other.restore(b)
 assert.deepEqual(other.read(),db.read())
})
test('onboarding, draft and data survive file close and reopen',async()=>{
 const fs=await import('node:fs')
 const file='./roundtrip-'+uuid()+'.db'
 const raw=new DatabaseSync(file)
 const db=setup(raw)
 db.set('done','1');db.set('name','Fixture')
 db.album(a);db.save(v,p);db.stash('draft')
 raw.close()
 const fresh=new DatabaseSync(file)
 try{
 const r=setup(fresh)
 assert.equal(r.get('done'),'1')
 assert.equal(r.get('name'),'Fixture')
 assert.equal(r.draft(),'draft')
 assert.equal(r.read().memories[0].date,'2020-02')
 }finally{fresh.close();fs.unlinkSync(file)}
})
test('partially initialized schema keeps visits and recreates missing indexes',()=>{
 const raw=new DatabaseSync(':memory:')
 const db=setup(raw)
 db.album(a); db.save(v,p)
 raw.exec('DROP INDEX labels; PRAGMA user_version=0')
 const reopened=setup(raw)
 assert.equal(reopened.read().memories[0].place,p.id)
 assert.equal(reopened.read().places[0].name,p.name)
 assert.ok(raw.prepare("SELECT 1 FROM sqlite_master WHERE name='labels'").get())
 raw.close()
})
test('incompatible unversioned places survive initialization',()=>{
 const raw=new DatabaseSync(':memory:')
 raw.exec("CREATE TABLE places(id INTEGER PRIMARY KEY,label TEXT); INSERT INTO places VALUES(1,'Original')")
 const db=setup(raw)
 const legacy=raw.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'legacy_places_%'").get()!.name
 assert.equal(raw.prepare('SELECT label FROM '+legacy).get()!.label,'Original')
 db.album(a); db.save(v,p)
 assert.equal(db.read().places[0].id,p.id)
 raw.close()
})

test('onboarding replay saves a new memory without consuming the previous draft',()=>{
 const db=setup()
 db.album(a); db.save(v,p); db.stash('prior')
 db.save({...v,id:uuid()},p,true)
 assert.equal(db.read().memories.length,2)
 assert.equal(db.draft(),'prior')
 db.save(v,p)
 assert.equal(db.draft(),undefined)
})

test('bookmarked places survive deleting the last visit and backup restore',()=>{
 const raw=new DatabaseSync(':memory:'),db=setup(raw)
 const poi={...p,address:'Street',category:'catering.cafe'}
 db.bookmark(poi,true);db.album(a);db.save(v,poi);db.remove(v.id)
 const other=setup();other.restore({version:1,...db.read(),files:{}})
 assert.equal(other.read().places[0].saved,1)
 assert.equal(other.read().places[0].address,'Street')
 other.bookmark(poi,false);assert.equal(other.read().places.length,0)
 raw.close()
})
test('existing version 1 place is upgraded in place and remains linked',()=>{
 const raw=new DatabaseSync(':memory:')
 const db=setup(raw)
 db.album(a);db.save(v,p)
 raw.exec('ALTER TABLE places DROP COLUMN address; ALTER TABLE places DROP COLUMN category; ALTER TABLE places DROP COLUMN saved; PRAGMA user_version=1')
 const upgraded=setup(raw).read()
 assert.equal(upgraded.places[0].saved,0)
 assert.equal(upgraded.memories[0].place,p.id)
 raw.close()
})
test('journey completion is atomic and independent of editor drafts',()=>{
 const db=setup();db.set('journey','in progress');db.stash('existing')
 assert.throws(()=>db.completeJourney('Jo',[],v,p))
 assert.equal(db.get('journey'),'in progress')
 assert.equal(db.get('done'),'')
 db.album(a);db.completeJourney('Jo',['Nature'],v,p)
 assert.equal(db.read().memories.length,1);assert.equal(db.get('name'),'Jo')
 assert.equal(db.draft(),'existing');assert.equal(db.get('journey'),'')
 assert.equal(db.get('done'),'1')
 db.completeJourney('Jo',[])
 assert.equal(db.read().memories.length,1)
})
test('cleanup snapshot retains draft and photos after SQLite closes',()=>{
 const raw=new DatabaseSync(':memory:'),db=setup(raw),id=uuid()
 db.album(a);db.save({...v,photos:[id]},p);db.stash('saved')
 const state=snapshot(db)
 raw.close()
 assert.equal(state.savedDraft,'saved')
 assert.deepEqual(state.archive.memories[0].photos,[id])
})
test('only first launch opens onboarding, even after interruption',()=>{
 const raw=new DatabaseSync(':memory:'),db=setup(raw)
 assert.equal(shouldShowWelcome(db),true)
 db.set('welcomeSeen','1')
 assert.equal(shouldShowWelcome(setup(raw)),false)
 const previous=setup()
 previous.set('journey','in progress')
 assert.equal(shouldShowWelcome(previous),false)
 previous.completeJourney('Jo',[])
 assert.equal(shouldShowWelcome(previous),false)
})

test('collection changes preserve visits and drafts, clear detached covers and roll back failures',()=>{
 const db=setup(), b={id:uuid(),name:'Another',cover:''}
 db.album({...a,cover:v.id});db.save(v,p);db.stash('draft')
 db.setMemberships(v.id,[a.id,b.id],b)
 assert.equal(db.read().memories[0].albums.length,2)
 assert.throws(()=>db.setMemberships(v.id,[uuid()]))
 assert.equal(db.read().memories[0].albums.length,2)
 db.setMemberships(v.id,[])
 assert.deepEqual(db.read().memories[0].albums,[])
 assert.equal(db.read().collections.find(c=>c.id===a.id)?.cover,'')
 assert.equal(db.draft(),'draft')
})

test('trail keeps repeat visits, ignores missing coordinates and starts from the oldest mapped visit',()=>{
 const other={...p,id:uuid(),lat:0,lon:0}
 const stops=trailStops([{...v,date:'2024'},{...v,place:null},{...v,place:other.id,date:'2022'},v],[{...p,lat:11,lon:124},other])
 assert.deepEqual(stops.map(s=>s.memory.date),['2020-02','2022','2024'])
 assert.equal(stops[2].place.id,p.id)
 assert.deepEqual(trailStops([v],[{...p,lat:null,lon:null}]),[])
})

test('trail rises on consecutive dates, falls after a week and waves between steady stops',()=>{
 const levels=trailLevels(['2024-02-28','2024-02-29','2024-03-01','2024-03-08','2024-03-11','2024-03-14'])
 assert.deepEqual(levels,[72,40,24,120,54,90])
 for(const [i,y] of levels.entries())assert.equal(trailY(levels,i),y)
 assert.equal(trailY(levels,2.5),72)
 assert.deepEqual(trailLevels(['2022','2024-02','2024-02-15']),[72,90,54])
})

test('home highlight skips unmapped and undated memories and falls back to the place',()=>{
 const places=[{...p,lat:0,lon:0}]
 const latestHighlight=(m:Parameters<typeof dailyHighlight>[0],p:Parameters<typeof dailyHighlight>[1])=>dailyHighlight(m,p,"2026-01-01")
 assert.equal(latestHighlight([v],[]),undefined)
 assert.equal(latestHighlight([{...v,date:''}],places),undefined)
 assert.equal(latestHighlight([{...v,place:null},v],places)?.subject,p.name)
 assert.equal(latestHighlight([{...v,title:'Jazz Festival'}],places)?.subject,'Jazz Festival')
})

test('anniversary wins, stays pinned during the day and falls back after deletion',()=>{
 const places=[{...p,lat:0,lon:0}], day='2026-05-03'
 const old={...v,id:uuid(),date:'2023-05-03'},recent={...v,date:'2026-05-02'}
 const pick=dailyHighlight([recent,old],places,day)
 assert.equal(pick?.label,'On this day')
 assert.equal(pick?.id,old.id)
 const saved=[day,old.id,pick?.label].join('|')
 assert.equal(dailyHighlight([recent,old],places,day,saved)?.id,old.id)
 assert.equal(dailyHighlight([recent],places,day,saved)?.id,recent.id)
 assert.equal(dailyHighlight([recent,old],places,'2026-05-04',saved)?.id,recent.id)
})

test('daily rotation includes favorites and skips recently viewed rediscovery picks',()=>{
 const places=[{...p,lat:0,lon:0}]
 const old={...v,id:uuid(),date:'2020-01-02',rating:'5'},recent={...v,date:'2025-12-01'}
 const days=Array.from({length:4},(_,i)=>'2026-01-0'+(i+3))
 const labels=days.map(day=>dailyHighlight([recent,old],places,day)?.label)
 assert.deepEqual(labels.sort(),['A favorite','A first moment','Rediscover','Your latest trail'])
 for(const day of days)assert.notEqual(dailyHighlight([recent,old],places,day,'',{[old.id]:day,[recent.id]:day})?.label,'Rediscover')
})
