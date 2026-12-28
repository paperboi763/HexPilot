'use strict'
let autoWorking=false,visibleIcons=[],worker=null,catalogKey='',labelsById=new Map()
let scanState='waiting',loopTimer=null,cycle=0,lastNotice='',misses=0,live=false
const automatically=()=>source?linkedScan:localStorage.getItem('hexpilot.scan.v1')==='on'
function autoControl(){
 const on=automatically()
 return `<div class="autoPanel">
 <label class="launch"><input id="autoscan" type="checkbox" ${on?'checked':''}> Automatisch scannen · alle 5 Sek.</label>
 <p>${source?'Für diese Overlay-Sitzung · '+esc(source.name):'Ohne Overlay wird nur ein eindeutig erkanntes Spielfenster geprüft.'} Die Bilder bleiben lokal und werden verworfen.</p>
 ${scanLabel()}</div>`
}
function scanLabel(){
 const on=automatically()
 const text={lost:'Fenster nicht mehr verfügbar · oben neu wählen',black:'Schwarzes Bild · TFT auf randlos umstellen',waiting:'Warte auf das Spielfenster',denied:'Bildschirmaufnahme erlauben oder Screenshot laden',hidden:'TFT einblenden · kein sichtbares Bild',paused:'Pausiert',working:'Lokale Erkennung läuft …',empty:'Bild gelesen · keine Treffer',found:'Erkannt',failed:'Aufnahme nicht lesbar · nächster Versuch automatisch'}
 return `<span class="scanState ${!on?'off':['denied','failed','lost','black'].includes(scanState)?'issue':''}">${scanState==='working'||scanState==='lost'||on||snapshotAt?text[scanState]+(snapshotAt&&['found','empty'].includes(scanState)?' · '+new Date(snapshotAt).toLocaleTimeString('de-DE'):''):'Scan pausiert'}</span>`
}
function markState(s){
 scanState=s
 for(const d of [document,pip?.document])if(d)for(const e of d.querySelectorAll('.scanState'))e.outerHTML=scanLabel()
}
function resetDetection(){
 visibleIcons=[];matches=[];status='';live=false;lastNotice='';misses=0
}
function setAutomatic(on){
 cycle++
 snapshotAt=0
 if(source)linkedScan=on
 else localStorage.setItem('hexpilot.scan.v1',on?'on':'off')
 if(live)resetDetection()
 if(!on&&!autoWorking&&!busy)forgetTemplates()
 scanState='waiting'
 document.querySelectorAll('.autoPanel').forEach(el=>el.outerHTML=autoControl())
 updateScan()
 toast(on?'Automatische Erkennung aktiviert':'Automatische Erkennung aus')
 startLoop()
}
function iconResults(){
 if(!visibleIcons.length)return ''
 return '<div class="symbols">'+visibleIcons.map(v=>`<div class="symbol">${img(v.id,v.name,'avatar')}<span><small>${v.type==='unit'?'Champion':'Item'}</small>${esc(v.name)}</span></div>`).join('')+'</div>'
}
function liveNotice(){
 if(!live||mini===4||!matches.length&&!visibleIcons.length)return ''
 const msg=matches.length?matches.map(i=>augs()[i]?.name).filter(Boolean).join(' · '):visibleIcons.slice(0,3).map(v=>v.name).join(' · ')
 return button('mini:4',ic('scan-line',14)+'Erkannt · '+esc(msg),'scanBadge')
}
function forgetTemplates(){
 if(worker)worker.terminate()
 worker=null;catalogKey='';labelsById=new Map()
}
function processImage(frame,labels){
 return new Promise((resolve,reject)=>{
  const w=worker
  if(!w){frame.close();reject(Error('worker stopped'));return}
  const timer=setTimeout(()=>{if(worker===w)forgetTemplates();reject(Error('image timeout'))},4500)
  w.onmessage=({data})=>{clearTimeout(timer);data?resolve(data):reject(Error('image processing'))}
  w.onerror=()=>{clearTimeout(timer);if(worker===w)forgetTemplates();reject(Error('worker'))}
  w.postMessage({frame,labels},[frame])
 })
}
async function loadTemplates(){
 const sig=set+'-'+lastTag
 if(worker&&sig===catalogKey)return
 forgetTemplates()
 const map=new Map()
 for(const u of comps().flatMap(c=>c.units)){
  map.set(u.id,{id:u.id,name:u.name,type:'unit'})
  for(const i of u.items)map.set(i.id,{id:i.id,name:i.name,type:'item'})
 }
 augs().forEach((a,index)=>map.set(a.img,{id:a.img,name:a.name,index,type:'aug'}))
 for(const [id,v] of Object.entries(book()))if(!map.has(id))map.set(id,{id,name:v.name,type:'item'})
 for(const [id,v] of Object.entries(db()))if(!map.has(id))map.set(id,{id,name:v.name,type:'unit'})
 const labels=[...map.values()].filter(v=>pictures[v.id]||bonusArt[v.id])
 if(!labels.length)throw Error('no templates')
 const sheet=document.createElement('canvas')
 sheet.width=16*48;sheet.height=Math.ceil(labels.length/16)*48
 const ctx=sheet.getContext('2d')
 for(let j=0;j<labels.length;j+=32)await Promise.all(labels.slice(j,j+32).map(async(v,k)=>{
  const im=new Image()
  im.src=pic(v.id)
  try{await im.decode();ctx.drawImage(im,((j+k)%16)*48,((j+k)>>4)*48,48,48)}catch{}
 }))
 const url=URL.createObjectURL(new Blob(['('+vision.toString()+')()'],{type:'text/javascript'}))
 worker=new Worker(url);URL.revokeObjectURL(url)
 await processImage(await createImageBitmap(sheet),labels.map(({id,type})=>({id,type})))
 catalogKey=sig;labelsById=map
}
async function detectIcons(bmp){
 await loadTemplates()
 const scale=Math.min(1,1280/bmp.width,800/bmp.height)
 const scaled=await createImageBitmap(bmp,{resizeWidth:Math.round(bmp.width*scale),resizeHeight:Math.round(bmp.height*scale),resizeQuality:'medium'})
 const ids=await processImage(scaled)
 return ids.map(id=>labelsById.get(id)).filter(Boolean)
}
function mergeDetections(text,icons){
 visibleIcons=icons.filter(v=>v.type!=='aug').slice(0,8)
 const glyphs=icons.filter(v=>v.type==='aug').map(v=>v.index)
 matches=[...new Set([...glyphs,...text])].slice(0,3)
}
async function autoNames(bmp){
 const w=await getEngine()
 const canvas=document.createElement('canvas')
 const scale=Math.min(2,1700/bmp.width)
 canvas.width=Math.round(bmp.width*scale);canvas.height=Math.round(bmp.height*scale*.72)
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.filter='grayscale(100%) invert(100%) contrast(220%)'
 ctx.drawImage(bmp,0,bmp.height*.12,bmp.width,bmp.height*.72,0,0,canvas.width,canvas.height)
 const raw=(await w.recognize(canvas)).data.text
 const hit=parseText(raw)
 if(hit.length===3||mini!==4||!pip)return hit
 // Stack the three card interiors so sparse OCR does not join adjacent titles.
 const cards=document.createElement('canvas')
 const width=Math.round(canvas.width*.3),height=Math.round(canvas.height*.55)
 cards.width=width+24;cards.height=(height+12)*3
 const brush=cards.getContext('2d')
 brush.fillStyle='#fff';brush.fillRect(0,0,cards.width,cards.height)
 for(let i=0;i<3;i++)brush.drawImage(canvas,Math.round(canvas.width*(.05+.3*i)),Math.round(canvas.height*.18),width,height,12,6+(height+12)*i,width,height)
 const extra=(await w.recognize(cards)).data.text
 return parseText(raw+'\n'+extra)
}
function clearLive(){
 if(live){resetDetection();updateScan()}
}
let retryScan=false
async function autoTick(manual=false){
 if(manual!==true&&!automatically()||!c()||busy)return
 if(autoWorking)return
 if(set!==activeSet){markState('paused');return}
 const token=cycle,key=lastTag,active=set
 const valid=()=>cycle===token&&(manual===true||automatically())&&set===active&&lastTag===key
 autoWorking=true
 let bmp
 try{
  markState('working')
  const frame=await client.gameFrame(manual===true,source?.id||null)
  if(!valid())return
  if(!frame.image){
   if(frame.state==='cooldown'){markState(live?'found':snapshotAt?'empty':'waiting');return}
   snapshotAt=0
   if(frame.state==='lost'){clearInterval(loopTimer);linkedScan=false}
   markState(frame.state)
   clearLive();updateScan();if(worker)forgetTemplates()
   return
  }
  markState('working')
  bmp=await createImageBitmap(new Blob([frame.image],{type:'image/png'}))
  if(!valid())return
  let stop
  const ocr=Promise.race([autoNames(bmp),new Promise((_,reject)=>{
   stop=setTimeout(()=>{
    const stalled=engine
    engine=null
    stalled?.then(w=>w.terminate()).catch(()=>{})
    reject(Error('OCR timeout'))
   },12000)
  })]).finally(()=>clearTimeout(stop))
  const [text,icons]=await Promise.allSettled([ocr,detectIcons(bmp)])
  if(!valid())return
  if(text.status==='rejected'&&icons.status==='rejected')throw Error('scan')
  snapshotAt=Date.now()
  const ids=text.value||[],hits=icons.value||[]
  if(!ids.length&&!hits.length){
   resetDetection();status=text.status==='rejected'?'Texterkennung nicht verfügbar.':'Keine eindeutigen Namen oder Symbole gefunden.';updateScan()
   markState('empty');return
  }
  misses=0
  mergeDetections(ids,hits)
  live=true
  status=matches.length?'Erkannte Augments · Vorlagenrang':'Erkannte Symbole'
  markState('found')
  const notice=matches.map(i=>augs()[i]?.name).filter(Boolean).join(' · ')
  if(notice&&notice!==lastNotice){
   toast('Augments · '+notice)
   if(!pip)client.notice(notice).catch(()=>{})
   lastNotice=notice
  }
  updateScan()
 }catch{
  if(valid()){markState('failed');clearLive()}
 }finally{
  bmp?.close()
  autoWorking=false
  if(!automatically()&&worker)forgetTemplates()
  settle()
  if(retryScan){retryScan=false;if(automatically())autoTick(true)}
 }
}
function startLoop(){
 clearInterval(loopTimer);retryScan=false
 if(!automatically())return
 if(autoWorking)retryScan=true
 loopTimer=setInterval(autoTick,5000)
 autoTick()
}
