import {geo} from '../src/provider.ts'
async function run(){
 const service=geo()
 for(const text of ['Tacloban City','Robinsons Place Tacloban','Rizal Park','SM Mall of Asia','Tokyo Tower']){
 try{const rows=await service.find({mode:'search',text},AbortSignal.timeout(18000))
 console.log(text,rows.length,rows.slice(0,2).map(r=>[r.name,r.category,r.city]))
 if(text==='Tokyo Tower'&&rows.length){
 const center:[number,number]=[rows[0].lon,rows[0].lat]
 for(const mode of ['reverse','nearby'] as const){await new Promise(r=>setTimeout(r,700));console.log(mode,(await service.find({mode,center},AbortSignal.timeout(18000))).length)}
 }}catch{console.log(text,'request failed')}
 await new Promise(r=>setTimeout(r,650))
 }
}
run()