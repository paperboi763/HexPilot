'use strict'
let source=null,linkedScan=false,pickerEpoch=0,editMode=false
let sourceList=[],sourceHtml='',snapshotAt=0
function sourceRows(list){
 const buttons=list.map((w,i)=>button('bind:'+i,ic('monitor',18)+'<span>'+esc(w.name)+'</span>'+(w.game?pill('Spiel','gold'):''),'sourceRow',w.name))
 const preferred=buttons.filter((_,i)=>list[i].likely),other=buttons.filter((_,i)=>!list[i].likely)
 return '<p>Wähle die laufende TFT-Partie im randlosen Fenster. Sie kann „League of Legends (TM) Client“ heißen.</p>'+
 '<div class="pickerRows">'+(preferred.join('')||'<p class="warn">Keine Partie erkannt. Öffne TFT und aktualisiere die Liste oder wähle das Fenster unten.</p>')+
 (other.length?'<details '+(!preferred.length?'open':'')+'><summary>Weitere Fenster ('+other.length+')</summary>'+other.join('')+'</details>':'')+'</div>'+
 '<p class="hint">Mit der Auswahl startet der lokale Scan alle 5 Sekunden für dieses Fenster. Keine Speicherung der Bilder.</p>'+
 button('refreshWindows',ic('refresh-cw',14)+'Liste aktualisieren','secondary')
}
function pickerContent(html){
 sourceHtml=html
 if(pip&&!pip.closed){
  mini=9;updatePip();pip.document.querySelector('.miniBody').scrollTop=0
 }else modal('TFT-Fenster auswählen','<div id="overlayPicker">'+html+'</div>')
}
async function pickWindow(){
 const epoch=++pickerEpoch
 sourceList=[]
 const inline=pip&&!pip.closed
 pickerContent('<p>Fenster werden gesucht …</p>')
 const active=()=>epoch===pickerEpoch&&(inline?pip&&!pip.closed&&mini===9:$('#modal').open&&$('#overlayPicker'))
 try{
  const list=await client.windows()
  if(!active())return
  sourceList=list
  pickerContent(sourceRows(list))
 }catch{
  if(active())pickerContent('<p>Kein Zugriff auf die Fenster. Erlaube HexPilot unter macOS die Bildschirmaufnahme und starte die App neu.</p>'+button('refreshWindows','Erneut versuchen','secondary'))
 }
}
async function bindWindow(i){
 const chosen=sourceList[i]
 if(!chosen)return
 const epoch=++pickerEpoch
 sourceList=[]
 const inline=pip&&!pip.closed
 pickerContent('<p>Verbindung zum Spielfenster …</p>')
 const ok=await client.attach(chosen.id,chosen.name).catch(()=>false)
 if(epoch!==pickerEpoch)return
 if(inline?(!pip||pip.closed||mini!==9):!$('#modal').open){
  if(ok)await client.attach(source?.id||null,source?.name)
  return
 }
 if(!ok){
  pickerContent('<p>Das Fenster ist nicht mehr verfügbar.</p>'+button('refreshWindows','Erneut suchen','secondary'))
  return
 }
 if(!inline)$('#modal').close()
 source=chosen
 linkedScan=true
 cycle++;snapshotAt=0;resetDetection();scanState='waiting'
 mini=inline||tab===1?4:tab===2?8:0
 if(!inline)createOverlay()
 if(!pip||pip.closed){releaseSource();return}
 client.focus()
 render()
 startLoop()
}
function releaseSource(){
 ++pickerEpoch
 if(!source)return
 sourceList=[];sourceHtml='';source=null;linkedScan=false;editMode=false
 client.attach(null).catch(()=>{})
 cycle++;snapshotAt=0;resetDetection();scanState='waiting'
 updateScan()
 document.querySelectorAll('.autoPanel').forEach(el=>el.outerHTML=autoControl())
 startLoop()
}
function stopTyping(){
 if(editMode){editMode=false;client.typing(false)}
}
function openOverlay(){
 if(!c()){client.show();return}
 if(pip&&!pip.closed){
  client.focus()
  if(scanState==='lost')pickWindow()
  return
 }
 pickWindow()
}
function overlayTabs(){
 const tabs=[[0,'Board','hexagon'],[4,'Augments','gem'],[8,'Konter','shield'],[1,'Shop','users'],[2,'Items','sword'],[3,'Plan','route'],[5,'Mehr','layout-grid']]
 return '<div class="miniNav">'+tabs.map(([i,t,k])=>button('mini:'+i,ic(k,15)+t,i===mini||i===5&&[6,7].includes(mini)?'current':'',i===4?'Augments scannen':t)).join('')+'</div>'
}
function linkedControls(){
 return `<div class="sourceBar">${button('refreshWindows',ic('monitor',14)+'<span>'+esc(source?.name||'Fenster wählen')+'</span>'+ic('chevron-down',13),'linked','Spielfenster wechseln')}
 ${button('linkedToggle',scanState==='lost'?'Neu verbinden':automatically()?'Scan pausieren':'Scan starten','sub gold')}</div>`
}
function overlayScan(){
 return `<div class="scanTop">${scanLabel()}${button('now',ic('scan-line',14)+'Jetzt scannen','secondary')}</div>
 <div id="miniResults">${result()}</div>
 <p class="hint">Die Ränge stammen aus der Vorlage „${esc(c().name)}“. Die Einschätzung bleibt für alle Partien gleich.</p>
 ${button('mini:5','Alle Augment-Ränge ansehen ›','sub gold')}`
}
function staticCards(){
 return matches.map(i=>{
  const a=augs()[i]
  if(!a)return ''
  const [g,why]=Coach.rank(a,c(),db(),book())
  return `<details class="readAug" data-aug="${i}"><summary>${augImg(a)}<span><b>${esc(a.name)}</b><small>${esc(why)}</small></span>${pill(g,'grade'+gradeOrder.indexOf(g))}</summary><p>${esc(a.info)}</p></details>`
 }).join('')
}
function counterView(){
 const x=c(),pool=opponents(x),other=pool.find(v=>v.i===enemy)||pool[0]
 if(!other)return shortNote('Dieses Set hat keine zweite Vorlage zum Vergleichen.')
 const {b,risks,i}=other
 const alternatives=pivots(x,b)
 const buttons=pool.filter(v=>v.score>0).slice(0,3).map(v=>button('rival:'+v.i,img(v.b.units[0].id,v.b.name,'tile')+'<span>'+esc(v.b.name)+'</span>',v.i===i?'on':'' )).join('')
 return `<div class="opponent"><small>Vergleich der Teamvorlagen · keine Lobbydaten</small>
 <h3>${buttons?'Mögliche Konter':'Vorlagen vergleichen'}</h3><div class="rivals">${buttons}</div>
 <label>Gegnerische Comp<select id="enemy">${enemyOptions(i)}</select></label>
 <div class="matchup">${risks.map(r=>'<div><b>'+esc(r.tag)+'</b><p>'+esc(r.why)+'</p><strong>'+esc(r.adjust)+'</strong></div>').join('')||shortNote('Kein eindeutiger Nachteil aus den Items. Die Position der Carries und gemeinsame Picks bleiben wichtig.')}
 ${matchNotes(x,b).map(([,name,note])=>'<details><summary>'+esc(name)+'</summary><p>'+esc(note)+'</p></details>').join('')}</div>
 <h3>Alternativen</h3>${alternatives.map(v=>button('pivotTo:'+v.i,img(v.x.units[0].id,'','tile')+'<span>'+esc(v.x.name)+'<small>'+esc(v.keep.join(' · ')||'Andere Items')+'</small></span>›','altPick')).join('')||button('mini:6','Item-Überschneidungen vergleichen ›','sub gold')}
 </div>`
}
// Native select popups can take focus from a game even when their parent is non-activating.
function overlaySelects(d){
 for(const el of d.querySelectorAll('select')){
  const host=d.createElement('div')
  host.className='choiceBox '+el.id
  const label=el.options[el.selectedIndex]?.textContent||'Auswählen'
  host.innerHTML=button('expand',esc(label)+ic('chevron-down',14),'choiceFace')+'<div class="choiceList" hidden>'+Array.from(el.options).map(o=>button('option:'+o.value,esc(o.textContent),o.selected?'current':'')).join('')+'</div>'
  el.hidden=true
  el.after(host)
 }
}
function overlayAction(action,n,b){
 const d=b.ownerDocument
 switch(action){
 case 'expand':{
  const box=b.nextElementSibling
  const rect=b.getBoundingClientRect()
  d.querySelectorAll('.choiceList').forEach(e=>{if(e!==box)e.hidden=true})
  box.hidden=!box.hidden
  box.classList.toggle('upward',rect.top>d.documentElement.clientHeight*.55)
  return true
 }
 case 'option':{
  const sel=b.closest('.choiceBox').previousElementSibling
  if(n<0){b.parentNode.hidden=true;return true}
  sel.value=String(n)
  change({target:sel})
  return true
 }
 case 'rival':enemy=n;render();break
 case 'refreshWindows':stopTyping();pickWindow();return true
 case 'bind':bindWindow(n);return true
 case 'linkedToggle':if(scanState==='lost'){pickWindow();return true}setAutomatic(!automatically());updatePip();return true
 case 'now':if(scanState==='lost')pickWindow();else autoTick(true);return true
 case 'home':client.show();return true
 case 'typing':editMode=!editMode;client.typing(editMode);updatePip();return true
 case 'mini':
  if(n!==7&&editMode){editMode=false;client.typing(false)}
  mini=n
  if(n===8&&tab!==2)ensureEnemy(true)
  updatePip()
  if(n===4)autoTick(true)
  break
 default:return false
 }
 if(pip&&!pip.closed)pip.document.querySelector('.miniBody').scrollTop=0
 return true
}
