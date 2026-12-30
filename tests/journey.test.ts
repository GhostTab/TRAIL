import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {advance,previous,resume,type Answers} from '../src/journey'
const first:Answers={name:'Jo',step:0,include:false,likes:['Nature and outdoors'],previous:4,m:{id:randomUUID(),title:'',category:'Place',place:null,date:'2022',end:'',created:0,updated:0,notes:'A walk',rating:'',companions:'',details:{},photos:[randomUUID()],albums:[]}}
test('resume each conversational step, then go back and skip without losing answers',()=>{
 let a=first
 for(const i of [0,1,2,4,5]){
 assert.equal(a.step,i)
 assert.deepEqual(resume({get:()=>JSON.stringify(a)} as never,first),a)
 if(i<5)a=advance(a)
 }
 assert.ok(a.include)
 assert.equal(previous(a).step,4)
 assert.equal(advance(previous(a),true).include,false)
 assert.equal(previous(previous(a)).step,2)
 const skipped=advance(previous(a),true)
 assert.equal(skipped.step,5)
 assert.equal(previous(skipped).step,4)
 assert.equal(previous(skipped).m.notes,'A walk')
})
test('migrate unfinished location step without losing the memory',()=>{
 const a={...first,step:3,p:{name:'',id:randomUUID(),lat:0,lon:0,source:'manual',city:'',external:''}}
 assert.deepEqual(resume({get:()=>JSON.stringify(a)} as never,first),{...first,step:4})
})