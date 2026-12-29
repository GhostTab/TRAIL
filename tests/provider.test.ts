import test from 'node:test'
import assert from 'node:assert/strict'
import {geo,latest} from '../src/provider.ts'
test('autocomplete thresholds, bias, deduplication and quota',async()=>{
 const s=new AbortController().signal
 const f={properties:{name:'Fixture',lon:12,lat:15,place_id:'test'}}
 const p=geo('test',async u=>{assert.match(String(u),/bias=proximity%3A12%2C15/);return Response.json({features:[f,f,{}]})})
 assert.deepEqual(await p.find({mode:'search',text:'no'},s),[])
 assert.equal((await p.find({mode:'search',text:'test',center:[12,15]},s)).length,1)
 await assert.rejects(geo('').find({mode:'nearby'},s),/key/)
 await assert.rejects(geo('test',async()=>new Response('',{status:429})).find({mode:'reverse',center:[1,2]},s),/quota/)
})
test('ignore stale responses even when transport ignores abort',async()=>{
 const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms))
 const a=latest({async find(r){if(r.mode==='nearby')await wait(700);return []}})
 const calls:string[]=[]
 a.run({mode:'nearby'},()=>calls.push('old'))
 await wait(50)
 a.run({mode:'reverse'},()=>calls.push('new'))
 await wait(800)
 assert.deepEqual(calls,['new'])
})
test('nearby and reverse use explicit lon/lat and discard invalid results',async()=>{
 const requests:URL[]=[]
 const p=geo('fixture',async u=>{requests.push(new URL(String(u)));return Response.json({features:[{properties:{name:'invalid',lon:0,lat:92}}]})})
 for(const mode of ['nearby','reverse'] as const)assert.deepEqual(await p.find({mode,center:[15,20]},new AbortController().signal),[])
 assert.equal(requests[0].pathname,'/v2/places')
 assert.equal(requests[0].searchParams.get('filter'),'circle:15,20,1200')
 assert.equal(requests[1].searchParams.get('lat'),'20')
 assert.equal(requests[1].searchParams.get('lon'),'15')
})
test('empty autocomplete falls back to full search, caches and preserves area',async()=>{
 const calls:URL[]=[]
 const client=geo('fixture',async input=>{
 const u=new URL(String(input));calls.push(u)
 return Response.json({features:u.pathname.endsWith('autocomplete')?[]:[{properties:{name:'Fixture',lat:10,lon:120,formatted:'Street, Town',categories:['catering.cafe']}}]})
 })
 const signal=new AbortController().signal
 for(let i=0;i<2;i++)assert.equal((await client.find({mode:'search',text:'coffee'},signal))[0].address,'Street, Town')
 assert.equal(calls.length,2)
 await client.find({mode:'nearby',center:[120,10],bounds:[119,9,121,11],category:'catering.cafe'},signal)
 assert.equal(calls[2].searchParams.get('filter'),'rect:119,9,121,11')
 assert.equal(calls[2].searchParams.get('categories'),'catering.cafe')
})