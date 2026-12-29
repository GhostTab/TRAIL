import {geo,apiKey} from '../src/provider.ts'
async function smoke(){
 if(!apiKey){console.log('Skipped live smoke test. No Geoapify key.');return}
 for(const text of ['Tacloban','Cebu','Manila','Tokyo','Lisbon']){
 const result=await geo().find({text,mode:'search'},AbortSignal.timeout(12000))
 if(!result.length)throw Error('No matches for '+text)
 console.log(text,result.length,'matches')
 await new Promise(resolve=>setTimeout(resolve,550))
 }
}
smoke().catch(()=>{console.error('Live smoke failed. Verify connectivity and quota.');process.exitCode=1})