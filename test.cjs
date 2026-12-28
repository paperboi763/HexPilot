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
test('Nur ein eindeutig erkennbares Spielfenster zulassen',()=>{
 const {target}=require('./client/game.cjs')
 const game={name:'League of Legends (TM) Client',id:'window:91:0'}
 const browser={name:'Teamfight Tactics - Chrome',id:'window:52:0'}
 assert.equal(target([game,browser]),game)
 assert.equal(target([browser]),null)
 assert.equal(target([{...game,id:'screen:0:0'}]),null)
 assert.equal(target([game,{name:'Teamfight Tactics',id:'window:55:0'}]),null)
 assert.equal(target([{...game,name:'League of Legends'}]),null)
})
test('Konter beruhen auf den zwei ausgewählten Vorlagen',()=>{
 const {matchup}=require('./client/planning.js')
 const [a,b]=example().data.comps
 b.units.forEach(u=>u.id='opponent'+u.id)
 assert.equal(matchup(a,b).score,0)
 a.units[0].items.push({id:'DA_HandOfJustice'})
 b.units[1].items.push({id:'DA_Morellonomicon'})
 assert.equal(matchup(a,b).risks[0].tag,'Heilungsreduktion')
 assert.equal(matchup(b,a).score,0)
})
test('Keine URL-Eingabe und keine veraltete Serverauswahl aus dem Profil', async t=>{
 const {Link}=require('./client/link.cjs')
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'hexpilot-config-'))
 t.after(()=>fs.rm(dir,{recursive:true,force:true}))
 await fs.writeFile(path.join(dir,'source.json'),JSON.stringify({url:'https://old.example.org'}))
 const client=new Link(dir,()=>{})
 await client.init()
 assert.equal(client.url,require('./client/server.json').url)
 assert.equal(client.state().url,undefined)
 assert.doesNotMatch(await fs.readFile('client/ui.js','utf8'), /hosturl|Meta-Server|configureServer/)
})

const coach=require('./client/coach')
const {inspect}=require('./client/updates.cjs')
test('Phasen unterscheiden Levelziele von Fast 8, Fast 9 und Reroll',()=>{
 const x=example().data.comps[0]
 for(const style of ['Fast 8','Fast 9','Reroll 5','Reroll 6','Reroll 7']){
  const rows=coach.road({...x,style})
  assert.equal(rows.length,6)
  assert.equal(rows[style.startsWith('Fast')?5:3][1],Number(style.at(-1)))
 }
})
test('Einkaufsziele und Rangfolge hängen von der Comp ab',()=>{
 const {comps}=example().data
 const x=comps[0];x.units[0].stars=3
 const list=coach.shop(x,comps,{})
 assert.equal(list[0].stars,3)
 assert.equal(list[0].group,'Kern')
 const aug={name:'Test',en:'Trade Sector'}
 assert.equal(coach.rank(aug,x,{})[0],'B')
 assert.equal(coach.rank(aug,{...x,style:'Reroll 6'},{} )[0],'S')
})
test('Pivot zählt doppelte Items nur bis zur verfügbaren Stückzahl',()=>{
 const [x,y]=example().data.comps
 x.units[0].items=[{id:'a'},{id:'a'},{id:'b'}]
 y.units[0].items=[{id:'a'},{id:'c'}]
 assert.deepEqual(coach.shared(x,y).kept,['a'])
 assert.equal(coach.shared(x,y).rate,1/3)
 assert.equal(coach.components(x,{a:{parts:['c','c']}})[0].n,4)
})
test('Sechs Varianten bleiben innerhalb des Boards, Spiegeln ist umkehrbar',()=>{
 const units=Array.from({length:18},(_,p)=>({p,items:[]}))
 for(let m=0;m<6;m++){
  const out=coach.arrange(units,m)
  assert.equal(new Set(out).size,18)
  assert(out.every(p=>Number.isInteger(p)&&p>=0&&p<28))
 }
 assert.deepEqual(coach.arrange(coach.arrange(units,5).map(p=>({p})),5),units.map(u=>u.p))
})
test('Zinsgrenze, Runden, EP und Wahrscheinlichkeiten',()=>{
 const w={gold:50,reserve:50,chance:20,left:1,total:10,income:5,rounds:2,xp:9}
 const r=coach.odds(w)
 assert.equal(r.cash,50);assert.equal(r.slow.rolls,10);assert.equal(r.fast.rolls,25)
 assert.equal(r.xpCost,12);assert.equal(r.passive,5)
 assert(Math.abs(r.fast.p-(1-.98**125))<1e-10)
 assert.equal(coach.odds({...w,left:0}).slow.p,0)
 assert.equal(coach.odds({...w,chance:100,left:10}).single,1)
})
test('Versionsprüfung lehnt Downgrade, Vorabversion und fremde Downloads ab',()=>{
 const r={tag_name:'v1.5.0',assets:[]}
 for(const [os,cpu,suffix]of [['win32','x64','Windows-x64.msi'],['darwin','x64','Mac-Intel.zip'],['darwin','arm64','Mac-Apple-Silicon.zip']]){
  const name='HexPilot-1.5.0-'+suffix
  const url='https://github.com/paperboi763/HexPilot/releases/download/v1.5.0/'+name
  r.assets=[{name,browser_download_url:url}]
  assert.equal(inspect(r,'1.4.0',os,cpu).url,url)
  r.assets[0].browser_download_url='https://example.com/'+name
  assert.equal(inspect(r,'1.4.0',os,cpu).direct,false)
 }
 assert(inspect(r,'1.5.0').current)
 assert(inspect(r,'1.10.0').current)
 assert(inspect({...r,draft:true}).error)
 assert(inspect({...r,prerelease:true}).error)
 assert(inspect({...r,tag_name:'../bad'}).error)
})


test('Manuelle Fensterbindung bleibt auch bei zwei identischen Titeln eindeutig',()=>{
 const {target}=require('./client/game.cjs')
 const selection={id:'window:321:0',name:'TFT - Partie'}
 const game={id:'window:90:0',name:'Teamfight Tactics'}
 const duplicate={...selection,id:'window:88:0'}
 const list=[game,duplicate,selection]
 assert.equal(target(list,selection),selection)
 assert.equal(target([duplicate,game],selection),null)
 assert.equal(target([{...selection,name:'Anderes Fenster'}],selection),null)
 assert.equal(target(list,{...selection,lost:true}),null)
})
test('Fensterwahl sortiert Spiele zuerst und schließt Desktop und HexPilot aus',()=>{
 const {choices}=require('./client/game.cjs')
 const list=[['window:1:0','Dashboard'],['window:2:0','TFT - Arena'],['window:3:0','HexPilot Overlay'],['screen:0:0','Desktop'],['window:4:0','League of Legends (TM) Client'],['window:5:0','Eigenes Fenster']]
 assert.deepEqual(choices(list.map(([id,name])=>({id,name})),['window:5:0']).map(w=>w.id),['window:4:0','window:2:0','window:1:0'])
})
test('Statische Augment-Begründungen berücksichtigen Spielstil und Kosten',()=>{
 const x=example().data.comps[0]
 const score=en=>coach.rank({name:en,en},x,{})[0]
 assert.equal(score('Aim High'),'C')
 x.units[1].cost=5;x.style='Fast 9'
 assert.equal(score('Aim High'),'S')
 assert.equal(score('Cloning'),'B')
 x.style='Reroll 5'
 assert.equal(score('Cloning'),'S')
 assert.equal(score('Team Building'),'S')
 assert.equal(score('Late Game Specialist'),'C')
})
test('Konter vergleichen Vorlagen und bieten bei fehlendem Risiko weiterhin alle Gegner an',()=>{
 const vm=require('node:vm')
 const teams=example().data.comps
 teams.forEach((v,i)=>v.units.forEach(u=>u.id+='_'+i))
 const context={comps:()=>teams}
 vm.runInNewContext(require('node:fs').readFileSync('client/planning.js','utf8'),context)
 assert.equal(context.threats(teams[0]).length,0)
 assert.equal(context.opponents(teams[0]).length,2)
 teams[0].units[0].items=[{id:'DA_HandOfJustice'}]
 teams[2].units[0].items=[{id:'DA_RedBuff'}]
 assert.equal(context.opponents(teams[0])[0].i,2)
 assert.equal(context.pivots(teams[0],teams[2])[0].i,1)
})
