const bundled={}
let lastTag=null,meta={},activeSet=0,remote={},pending
function fmt(time){return time?new Date(time).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'–'}
function stamp(){
 let label=set!==activeSet?'Set '+set+' · Archiv':meta.busy?'Prüfe Meta …':meta.error?'Update fehlgeschlagen':meta.hostStale?'Stand veraltet':'Patch '+meta.patch
 return button('sources','<i></i>'+esc(label),'patch '+(meta.error||meta.hostStale?'failed':''),'Aktualisierung und Einstellungen')
}
function welcome(){
 $('#top').innerHTML=`<div class="topin"><div class="brand">${logo}<b>Hex<span>Pilot</span></b></div><small>Desktop · 1.4.1</small></div>`
 $('#main').className='welcome'
 $('#main').innerHTML=`<section class="panel"><div class="emblem">${logo}</div>
 <h1>HexPilot startet</h1><div id="sync">${settingsPanel()}</div>
 <small>${ic('lock-keyhole',15)} Strategien und Bilder bleiben auf deinem Gerät.</small></section>`
}
function settingsPanel(){
 const retry=button('sync','Erneut versuchen','secondary')
 if(!c())return meta.error&&!meta.busy?`<p class="warn">Die Meta-Daten sind gerade nicht erreichbar. Für den ersten Start brauchst du Internet.</p>${retry}`:'<p>Aktuelle Comps und Augments werden geladen …</p>'
 return `<div class="syncbox"><div class="section"><h3>Meta · ${esc(meta.patch)}</h3><span>${meta.busy?'Aktualisiere …':meta.error||meta.hostStale?'Gespeicherter Stand':'Aktuell'}</span></div>
 <p>Letzter Abgleich <b>${fmt(meta.last)}</b></p>
 ${meta.error||meta.hostStale?'<p class="warn">Der letzte verfügbare Stand wird verwendet.</p>':''}
 <button class="secondary" data-do="sync" ${meta.busy?'disabled':''}>${ic('refresh-cw',16)}Jetzt abgleichen</button>
 <label class="launch"><input id="login" type="checkbox" ${meta.login?'checked':''}> Beim Anmelden starten</label>
 ${autoControl()}<div id="updates">${versionPanel()}</div>
 <p>Beim Schließen bleibt HexPilot aktiv. Über das App-Menü kannst du die App beenden.</p></div>`
}
function redrawStatus(){
 const box=$('#sync')
 if(box)box.innerHTML=settingsPanel()
 if($('.patch'))$('.patch').outerHTML=stamp()
}
function ingest(d){
 const old=c(),other=comps()[enemy]?.source,oldSet=set
 let customized=old&&pos.some((v,i)=>old.units[i]?.p!==v)
 activeSet=d.num
 sets[d.num]??='Aktuelle Saison'
 remote={...remote,...d.images}
 data[d.num]={comps:d.comps,aug:d.aug}
 if(!prefs.known||d.num>prefs.known){
  if(set===(prefs.known||19)&&!plan&&!customized)set=prefs.set=d.num
  prefs.known=d.num
 }
 if(!old||!data[set])set=prefs.set=d.num
 if(set===d.num){
   let id=prefs.selected?.[set]||old?.source
   idx=Math.max(0,comps().findIndex(x=>x.source===id))
   enemy=comps().findIndex(x=>x.source===other)
   if(enemy<0||enemy===idx)enemy=idx===0?1:0
   if(!plan){
    let before=old?.units.map(x=>x.id),current=c().units.map(x=>x.id)
    if(oldSet===set&&customized&&old.source===c().source&&before.length===current.length&&new Set(before).size===before.length&&current.every(id=>before.includes(id)))pos=current.map(id=>pos[before.indexOf(id)])
    else reset()
   }
   resetDetection()
 }
 ensureEnemy();store()
 const focusId=document.activeElement?.id
 render()
 if(['find','afind'].includes(focusId))document.getElementById(focusId)?.focus()
}
function state(s){
 let {data:d,...info}=s;meta=info
 if(d){
  const tag=d.hostOrigin+'|'+d.hostETag
  if(busy||autoWorking||$('#edit'))pending=d
  else if(!c()||tag!==lastTag||!d.hostETag){lastTag=tag;pending=null;ingest(d)}
 }
 redrawStatus()
}
function settle(){
 if(!busy&&!autoWorking&&!$('#modal').open&&pending){let d=pending;pending=null;lastTag=d.hostOrigin+'|'+d.hostETag;ingest(d)}
}
function safeCopy(raw){
 if(!raw||!Array.isArray(raw.units)||raw.units.length<1||raw.units.length>28||!['S','A','B','C','D'].includes(raw.tier)||!/^([a-f0-9-]{36})$/i.test(raw.source))throw Error()
 const str=(s,n=100)=>String(s||'').slice(0,n)
 const id=s=>{if(typeof s!=='string'||!/^[a-z0-9_+.()-]{1,140}$/i.test(s))throw Error();return s}
 return {source:id(raw.source),tier:raw.tier,art:id(raw.art),style:str(raw.style,30),original:str(raw.original),name:str(raw.name),tip:str(raw.tip,1400),difficulty:str(raw.difficulty,30),units:raw.units.map(u=>{
 if(!Number.isInteger(u.p)||u.p<0||u.p>27||!Array.isArray(u.items))throw Error()
 return {name:str(u.name),id:id(u.id),p:u.p,stars:[2,3,4].includes(u.stars)?u.stars:1,cost:Math.min(10,+u.cost||1),items:u.items.slice(0,4).map(j=>({id:id(j.id),name:str(j.name)}))}
 })}
}
async function chooseWindow(){
 if(busy)return
 await client.show()
 modal('Spielfenster wählen','<p>Fensterliste wird geladen …</p>')
 try{
 let choices=await client.windows()
 if(!$('#modal').open)return
 modal('Spielfenster wählen',`<p>Eine lokale Aufnahme des gewählten Fensters wird ausgewertet. Unter macOS benötigt HexPilot die Berechtigung zur Bildschirmaufnahme.</p><div class="windowList">${choices.map((w,i)=>button('photo:'+i,ic('monitor',17)+esc(w.name),'secondary')).join('')||'<p>Keine Fenster gefunden. Prüfe die Bildschirmaufnahme-Berechtigung.</p>'}</div>${button('shot','Screenshot auswählen','secondary')}`)
 document.querySelectorAll('.windowList button').forEach((el,i)=>el.onclick=async()=>{
   $('#modal').close()
   try{
    let bytes=await client.photo(choices[i].id)
    if(!bytes)throw Error()
    await scan(new Blob([bytes],{type:'image/png'}))
   }catch{toast('Fenster nicht verfügbar. Verwende einen Screenshot.')}
 })
 }catch{modal('Aufnahme nicht verfügbar','<p>Erlaube die Bildschirmaufnahme in den Systemeinstellungen oder lade einen Screenshot.</p>'+button('shot','Screenshot auswählen','secondary'))}
}
async function launch(){
 welcome()
 client.closed(()=>{pip=null;releaseSource();if(c())head()})
 client.toggle(openOverlay)
 client.onState(state)
 $('#modal').addEventListener('close',()=>{if(!$('#modal').open){$('#modal').innerHTML='';settle()}})
 state(await client.initial())
 checkVersion();startLoop()
}
launch()
