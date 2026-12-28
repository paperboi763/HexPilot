'use strict'
const dns=require('node:dns').promises
const http=require('node:http')
const https=require('node:https')
const net=require('node:net')
const {createGunzip}=require('node:zlib')
const fs=require('node:fs/promises')
const {Scheduler}=require('./sync.cjs')
const defaultServer=require('./server.json').url
function privateIP(ip){
 if(net.isIP(ip)!==4)return false
 const [a,b]=ip.split('.').map(Number)
 return a===10||a===127||a===192&&b===168||a===172&&b>=16&&b<=31||a===100&&b>=64&&b<=127
}
function origin(raw){
 if(typeof raw!=='string'||!raw.trim()||raw.length>255)throw Error('Serveradresse eingeben.')
 const text=raw.trim()
 let u
 try{u=new URL(text.includes('://')?text:'https://'+text)}catch{throw Error('Ungültige Adresse.')}
 if(u.username||u.password||u.search||u.hash||!['/','/health','/v1/meta'].includes(u.pathname)||!/^([a-z0-9.-]+)$/.test(u.hostname))throw Error('Nur die Basisadresse ohne Zugangsdaten, Pfad oder Parameter angeben.')
 if(u.protocol==='https:'&&['','8443','10000'].includes(u.port))return u.origin
 if(u.protocol==='http:'&&['8765','8766'].includes(u.port))return u.origin
 throw Error('Öffentliche Server erfordern HTTPS auf Port 443, 8443 oder 10000.')
}
const str=(v,max=200)=>typeof v==='string'&&v.length<=max
const key=v=>str(v,144)&&/^[A-Za-z0-9_+.()-]+$/.test(v)&&!Object.hasOwn(Object.prototype,v)
const unit=u=>u&&key(u.id)&&str(u.name)&&Number.isInteger(u.cost)&&u.cost>=1&&u.cost<=10&&Number.isInteger(u.stars)&&u.stars>=1&&u.stars<=4&&Number.isInteger(u.p)&&u.p>=0&&u.p<=27&&Array.isArray(u.items)&&u.items.length<=4&&u.items.every(i=>i&&key(i.id)&&str(i.name))
function comp(c){
 return c&&str(c.source,36)&&/^[a-f0-9-]{36}$/i.test(c.source)&&str(c.name)&&str(c.original)&&str(c.tip,1400)&&str(c.difficulty,40)&&key(c.art)&&['S','A','B','C','D'].includes(c.tier)&&str(c.style,20)&&/^(Fast|Reroll) [3-9]$/.test(c.style)&&Array.isArray(c.units)&&c.units.length>=3&&c.units.length<=18&&c.units.every(unit)&&new Set(c.units.map(u=>u.p)).size===c.units.length
}
function validate(r,previous){
 if(!r||r.service!=='HexPilot'||r.api!==1||!r.ready)throw Error('Der Server hat noch keinen gültigen Stand. Statusseite prüfen.')
 const d=r.data
 if(!(d&&Number.isInteger(d.num)&&d.num>=19&&d.num<=99&&str(d.patch,10)&&/^\d{2}\.\d{1,2}[a-z]?$/.test(d.patch)&&Number(d.patch.split('.')[0])===d.num&&Number.isSafeInteger(d.sourceTime)&&Number.isSafeInteger(r.last)&&r.last>0&&Number.isSafeInteger(r.next)&&Array.isArray(d.comps)&&d.comps.length>=3&&d.comps.length<=160&&d.comps.every(comp)&&new Set(d.comps.map(c=>c.source)).size===d.comps.length&&Array.isArray(d.aug)&&d.aug.length>=50&&d.aug.length<=1500&&d.aug.every(a=>a&&str(a.name)&&str(a.en)&&str(a.info,1200)&&key(a.img))&&d.images&&Object.entries(d.images).every(([k,v])=>key(k)&&str(v,300)&&/^https:\/\/ddragon\.leagueoflegends\.com\/cdn\/\d+\.\d+\.\d+\/img\/tft-(champion|item|augment)\/[a-z0-9_+.()%~-]+\.png$/i.test(v))))throw Error('Serverdaten sind unvollständig oder ungültig.')
 if(previous&&(d.num<previous.num||d.sourceTime<previous.sourceTime))throw Error('Der Serverstand ist älter als dein lokaler Stand.')
 return {...d,hostLast:r.last,hostNext:r.next,hostStale:!!r.stale}
}
async function fromHost(raw,previous,options={}){
 const url=new URL(origin(raw))
 const secure=url.protocol==='https:'
 const config={hostname:url.hostname,port:url.port||(secure?443:8766),path:'/v1/meta',signal:AbortSignal.timeout(14000),headers:{Accept:'application/json','Accept-Encoding':'gzip'}}
 if(secure){
  config.rejectUnauthorized=true
  config.minVersion='TLSv1.2'
  if(options.ca)config.ca=options.ca
  if(options.lookup)config.lookup=options.lookup
 }else{
  // Only public HTTPS requests should use the configured proxy.
  config.agent=false
  const ip=(await dns.lookup(url.hostname,{family:4,all:true}).catch(()=>[])).find(a=>privateIP(a.address))?.address
  if(!ip)throw Error('HTTP ist nur im privaten IPv4-Netz erlaubt.')
  config.hostname=ip
 }
 if(previous?.hostETag&&previous.hostOrigin===url.origin&&/^W\/"hp-[0-9a-z-]{1,90}"$/.test(previous.hostETag))config.headers['If-None-Match']=previous.hostETag
 return new Promise((resolve,reject)=>{
  const req=(secure?https:http).get(config,async res=>{
   try{
    if(res.statusCode===304&&config.headers['If-None-Match']){res.resume();resolve(previous);return}
    if(res.statusCode===503)throw Error('Der Server lädt noch Daten.')
    if(res.statusCode===429)throw Error('Server ausgelastet. Bitte später erneut versuchen.')
    if(res.statusCode!==200||!res.headers['content-type']?.startsWith('application/json'))throw Error('Keine gültige Serverantwort.')
    let bytes=0,buf=[]
    const stream=res.headers['content-encoding']==='gzip'?res.pipe(createGunzip()):res
    if(stream!==res)res.on('error',e=>stream.destroy(e))
    for await(const part of stream){
     bytes+=part.length
     if(bytes>3000000)throw Error('Antwort zu groß.')
     buf.push(part)
    }
    const result=validate(JSON.parse(Buffer.concat(buf).toString()),previous)
    resolve({...result,hostOrigin:url.origin,hostETag:res.headers.etag||''})
   }catch(e){res.destroy();reject(e)}
  })
  req.on('error',()=>reject(Error('Server nicht erreichbar. Adresse, HTTPS und Internetverbindung prüfen.')))
 })
}
class Link extends Scheduler{
 constructor(dir,notify){
  super(dir,notify)
  this.url='';this.connecting=false
  this.fetcher=old=>fromHost(this.url,old)
 }
 async init(){
  await super.init()
  let configured=defaultServer
  try{configured=JSON.parse(await fs.readFile(this.file('source.json'),'utf8')).url}
  catch(e){if(e.code!=='ENOENT')this.error='Gespeicherte Serveradresse nicht lesbar.'}
  try{if(configured)this.url=origin(configured)}catch{this.error='Bitte Serveradresse erneut eingeben.'}
  this.next=this.url?0:null
 }
 state(){
  return {...super.state(),url:this.url,hostLast:this.data?.hostLast,hostNext:this.data?.hostNext,hostStale:this.data?.hostStale,busy:this.busy||this.connecting}
 }
 async tick(force=false){if(this.url&&!this.connecting)await super.tick(force)}
 async change(value){
  if(this.busy||this.connecting)throw Error('Abruf läuft. Bitte kurz warten.')
  const address=value===''?'':origin(value)
  this.connecting=true
  try{
   const first=address?await fromHost(address,this.data):null
   const dest=this.file('source.json')
   await fs.writeFile(dest+'.tmp',JSON.stringify({url:address}),{mode:0o600})
   await fs.rename(dest+'.tmp',dest)
   this.url=address
   if(!first){this.error='';this.next=null;return}
   const saved=this.fetcher
   this.fetcher=async()=>first
   try{await super.tick(true)}finally{this.fetcher=saved}
   if(this.error)throw Error(this.error)
  }finally{this.connecting=false;this.onState(false)}
 }
}
module.exports={Link,fromHost,origin,privateIP,validate}
