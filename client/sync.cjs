'use strict'
const fs=require('node:fs/promises')
const path=require('node:path')
const SIX=6*60*60*1000
const clean=(v,n=160)=>typeof v==='string'?v.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim().slice(0,n):''
const idOK=v=>typeof v==='string' && /^[a-zA-Z0-9_+.()-]{1,130}$/.test(v)
function check(v,msg='Datenformat der Quelle hat sich geändert.'){if(!v)throw Error(msg)}
function valid(d){
 return d&&Number.isInteger(d.num)&&Number.isFinite(d.sourceTime)&&Array.isArray(d.comps)&&d.comps.length>=3&&d.comps.every(c=>Array.isArray(c.units)&&c.units.every(u=>idOK(u.id)&&Array.isArray(u.items)))&&Array.isArray(d.aug)&&d.aug.length>=50&&d.images
}
async function atomic(filename,content){
 await fs.writeFile(filename+'.tmp',content,{mode:0o600})
 await fs.rename(filename+'.tmp',filename)
}
class Scheduler{
 constructor(dir,onState,fetcher,clock=Date.now){
  this.dir=dir;this.onState=onState;this.fetcher=fetcher;this.clock=clock
  this.last=0;this.next=0;this.error='';this.busy=false;this.data=null
 }
 file(name){return path.join(this.dir,name)}
 async init(){
  await fs.mkdir(this.dir,{recursive:true})
  for(const name of ['current.json','previous.json']){
   try{
    let saved=JSON.parse(await fs.readFile(this.file(name),'utf8'))
    if(valid(saved.data)&&Number.isFinite(saved.last)){
     this.last=saved.last;this.data=saved.data
     if(name==='current.json')this.next=Math.min(this.last+SIX,this.clock()+SIX)
     break
    }
   }catch{}
  }
 }
 state(){return {last:this.last,next:this.next,busy:this.busy,error:this.error,patch:this.data?.patch,sourceTime:this.data?.sourceTime}}
 async tick(force=false){
  if(this.busy||(!force&&this.clock()<this.next))return
  this.busy=true;this.onState(false)
  let changed=false
  try{
   const data=await this.fetcher(this.data)
   check(valid(data))
   const last=this.clock()
   if(this.data)await atomic(this.file('previous.json'),JSON.stringify({data:this.data,last:this.last}))
   await atomic(this.file('current.json'),JSON.stringify({data,last}))
   this.data=data;this.last=last;this.error='';changed=true
  }catch(e){
   this.error=e instanceof TypeError||e.name==='TimeoutError'?'Keine Verbindung zur Datenquelle.':clean(e.message,140)
  }finally{
   this.busy=false;this.next=this.clock()+(this.url?15*60*1000:SIX);this.onState(changed)
  }
 }
}
module.exports={Scheduler,SIX}
