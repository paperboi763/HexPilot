'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {origin,privateIP,validate,fromHost}=require('./client/link.cjs')
const {Scheduler}=require('./client/sync.cjs')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
function example(){
 const comps=[1,2,3].map(n=>({
  source:'00000000-0000-0000-0000-00000000000'+n,art:'unit1',tier:'A',
  name:'Test '+n,original:'',tip:'',difficulty:'',style:'Fast 8',
  units:[1,2,3].map(p=>({p,cost:1,stars:1,id:'unit'+p,name:'Test',items:[]}))
 }))
 const aug=Array.from({length:50},(_,i)=>({name:'Test',en:'Test',img:'a'+i,info:''}))
 return {api:1,service:'HexPilot',ready:true,last:100,next:200,data:{num:19,sourceTime:90,patch:'19.1',images:{},comps,aug}}
}
test('Öffentliche Basisadresse, keine Zugangsdaten oder Umleitungen',()=>{
 assert.equal(origin('example.org:8443/health'),'https://example.org:8443')
 assert.equal(origin('https://example.org/v1/meta'),'https://example.org')
 for(const v of ['https://name:pw@example.org','https://example.org/?token=a','https://example.org/other','http://example.org','file:///tmp/x'])assert.throws(()=>origin(v))
 const url=require('./client/server.json').url
 if(url)assert.equal(origin(url),url)
})
test('HTTP nur für lokale oder private Ziele',async()=>{
 assert.ok(privateIP('127.0.0.1')&&privateIP('192.168.0.1'))
 assert.ok(!privateIP('8.8.8.8')&&!privateIP('169.254.169.254'))
 await assert.rejects(fromHost('http://203.0.113.1:8766'),/privaten IPv4/)
})
test('Ungültige Antworten, fremde Bildquellen und ältere Daten ablehnen',()=>{
 const response=example()
 const good=validate(response)
 assert.equal(good.comps.length,3)
 assert.throws(()=>validate(response,{...good,sourceTime:1000}))
 response.data.images.unit1='https://example.org/test.png'
 assert.throws(()=>validate(response))
 response.data.images={}
 response.data.comps[0].units[0].p=2
 assert.throws(()=>validate(response))
 assert.throws(()=>validate({ready:false}))
})
test('15 Minuten zwischen Abrufen, letzter gültiger Stand bei Ausfall und Neustart',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'hexpilot-'))
 t.after(()=>fs.rm(dir,{recursive:true,force:true}))
 let now=1000,count=0
 const s=new Scheduler(dir,()=>{},async()=>{
  if(++count>1)throw Error('offline')
  return validate(example())
 },()=>now)
 s.url='https://example.org'
 await s.init()
 await s.tick()
 now+=899999
 await s.tick()
 assert.equal(count,1)
 now++
 await s.tick()
 assert.equal(count,2)
 assert.equal(s.error,'offline')
 const restored=new Scheduler(dir,()=>{})
 await restored.init()
 assert.deepEqual(restored.data,s.data)
 assert.equal(restored.data.patch,'19.1')
})
test('HTTPS berücksichtigt den konfigurierten Proxy und prüft das Zertifikat',async t=>{
 const https=require('node:https')
 const {Readable}=require('node:stream')
 const {EventEmitter}=require('node:events')
 let options
 t.mock.method(https,'get',(config,callback)=>{
  options=config
  const res=Readable.from([Buffer.from(JSON.stringify(example()))])
  res.statusCode=200
  res.headers={'content-type':'application/json'}
  process.nextTick(callback,res)
  return new EventEmitter()
 })
 const data=await fromHost('https://example.org:8443')
 assert.equal(data.patch,'19.1')
 assert.equal(options.agent??https.globalAgent,https.globalAgent)
 assert.equal(options.rejectUnauthorized,true)
 assert.equal(options.minVersion,'TLSv1.2')
 assert.equal(options.path,'/v1/meta')
})
