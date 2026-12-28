'use strict'
let guide=0,stage=0,layoutMode=0,recipeFilter='',rankFilter='',showRecipes=false
let alpha=Number(localStorage.getItem('hexpilot.alpha'))||96
const pages=['Board','Fahrplan','Einkauf','Items','Pivots','Augment-Ränge','Economy']
const db=()=>set===catalog.set?catalog.champions:{}
const book=()=>set===catalog.set?catalog.items:{}
const shortNote=t=>`<p class="hint">${esc(t)}</p>`
const pill=(s,t)=>`<span class="chip ${t||''}">${esc(s)}</span>`
const coachTitle=(name,desc,more='')=>`<div class="section guideHead"><h2>${esc(name)}</h2>${more}</div>${desc?shortNote(desc):''}`
function guideTabs(){
 return `<div class="guideNav">${pages.map((t,i)=>button('guide:'+i,t,i===guide?'current':'')).join('')}</div>`
}
function guidePanel(){
 const panels=[null,timeline,shopping,kit,pivotPage,augRanks,economy]
 return '<section class="panel guidePanel">'+panels[guide]()+'</section>'
}
function timeline(tiny=false){
 const rows=Coach.road(c())
 const row=rows[stage]
 const picks=Coach.components(c(),book()).slice(0,3)
 const opening=stage<2&&picks.length?`<div class="opening"><b>Passt der Start?</b><p>${c().style.startsWith('Reroll')?'Frühe Kopien von '+esc(c().units[0].name)+' sprechen für diesen Reroll-Plan.':'Eine aufgewertete Front und ein früher Träger für die Carry-Items erleichtern das Sparen.'} Ohne passende Komponenten lohnt sich der Vergleich mit anderen Vorlagen.</p><div class="carryOver">${picks.map(v=>renderItem(v.id,!tiny)).join('')}${button(tiny?'mini:6':'guide:4','Pivots ansehen ›','sub gold')}</div></div>`:''
 return coachTitle('Fahrplan',tiny?'':('Orientierung für '+c().style+' · Die Goldziele gelten vor einem größeren Roll. Wähle die Phase selbst.'),pill(c().style,'gold'))+
 `<div class="phasesNav">${rows.map((r,i)=>button('stage:'+i,'<b>'+r[0]+'</b><small>Lvl '+r[1]+'</small>',stage===i?'current':'')).join('')}</div>
 <div class="focusStage"><div>${pill('Phase '+row[0],'gold')}<h3>${esc(row[3])}</h3><p>${esc(row[4])}</p></div>
 <div class="stageStats"><div>Level<b>${row[1]}</b></div><div>Goldziel<b>${row[2]}</b></div></div></div>
 ${opening}<div class="timeline">${rows.map((r,i)=>button('stage:'+i,`<strong>${r[0]}</strong><span>${esc(r[3])}</span><small>Lvl ${r[1]}</small><b>${r[2]} G</b>`,stage===i?'selected':'')).join('')}</div>`+
 shortNote('Planwerte für einen typischen Verlauf. Keine automatische Phasenerkennung.')
}
const shoppingList=()=>Coach.shop(c(),comps(),db())
const progressKey=()=>set+'-'+c().source
const checked=()=>prefs.shopping?.[progressKey()]||[]
const shopLabels={'Kern':'Für das Endboard aufheben','Ergänzung':'Team und aktive Merkmale vervollständigen','Übergang':'Verkauf erst nach Ersatz und gesichertem Item-Transfer','Alternative':'Ersatz bei fehlendem Kernchampion','Luxus':'Spätes Upgrade bei freiem Platz und Budget'}
function shopping(tiny=false){
 const list=shoppingList(),done=checked()
 let n=list.filter(v=>done.includes(v.id)).length,group=''
 const top=coachTitle('Einkaufsliste',tiny?'':'Ziele pro Comp abhaken. Frühe Träger und Ersatz sind Vorschläge nach Rolle, Merkmal und Preis. Freischaltungen beachten.',button('clearChecks',ic('rotate-ccw',14)+'Zurücksetzen','sub'))
 return top+`<div class="meter"><div><progress max="${list.length}" value="${n}"></progress></div><b>${n} / ${list.length}</b></div>`+
 list.map((u,i)=>{
  let heading=group!==u.group
  group=u.group
  return (heading?`<div class="groupTitle">${pill(group,'shop'+Object.keys(shopLabels).indexOf(group))}<small>${shopLabels[group]}</small></div>`:'')+
   button('check:'+i,`<span class="tick">${done.includes(u.id)?'✓':''}</span>${img(u.id,u.name,'tile cost'+u.cost)}<span class="unitText"><strong>${esc(u.name)}</strong><small>${u.target?'Für '+esc(u.target):esc(db()[u.id]?.traits.join(' · ')||'Teamvorlage')}</small></span><span class="rating">${'★'.repeat(u.stars)}</span><b>${u.cost} G</b>`,'buyRow '+(done.includes(u.id)?'done':''),u.name+' abhaken')
 }).join('')+shortNote('Sterne sind Planungsziele. Für günstige Träger sind zwei Sterne optional.')
}
function checkOne(i){
 const u=shoppingList()[i]
 if(!u)return
 prefs.shopping??={}
 prefs.shopping[progressKey()]=checked().includes(u.id)?checked().filter(id=>id!==u.id):[...checked(),u.id]
 store()
}
function renderItem(id,withName=true){
 const name=book()[id]?.name||id
 return `<span class="itemToken" title="${esc(name)}">${img(id,name,'tile')}${withName?esc(name):''}</span>`
}
function pair(id,names=true){
 const parts=book()[id]?.parts||[]
 return parts.map(k=>renderItem(k,names)).join('<span class="plus">+</span>')
}
function recipes(){
 const parts=Object.keys(book()).filter(k=>!book()[k].parts.length)
 const items=Object.entries(book()).filter(([,v])=>v.parts.length===2&&(!recipeFilter||v.parts.includes(recipeFilter))).sort((a,b)=>a[1].name.localeCompare(b[1].name,'de'))
 return `<div class="components">${button('component:all','Alle',recipeFilter?'':'current')}${parts.map(id=>button('component:'+id,renderItem(id,false),recipeFilter===id?'current':'',book()[id].name)).join('')}</div>
 <p class="hint">${items.length} Rezepte · ${esc(book()[recipeFilter]?.name||'Alle Komponenten')} · Set ${catalog.set}</p>
 <div class="recipes">${items.map(([id])=>`<div>${renderItem(id)}<div>${pair(id,false)}</div></div>`).join('')}</div>`
}
function kit(tiny=false){
 const x=c(),parts=Coach.components(x,book())
 if(!parts.length)return coachTitle('Kern-Items','Für diese Saison sind noch keine lokalen Rezepte vorhanden.')+items()
 const top=coachTitle('Karussell & Items',tiny?'':'Priorität nach Bedarf im Team. Komponenten für den ersten Carry zählen stärker.',button('recipes',showRecipes?'Zurück zum Plan':'Alle Rezepte','secondary'))
 if(showRecipes)return top+recipes()
 const first=parts.slice(0,3)
 const holders=shoppingList().filter(u=>u.group==='Übergang')
 return top+`<div class="priority">${first.map((v,i)=>`<div><b>0${i+1}</b>${renderItem(v.id)}<small>${v.n}× · ${esc(v.uses[0].name)}</small></div>`).join('')}</div>
 <div class="partline">${parts.slice(3).map(v=>`<span>${renderItem(v.id,!tiny)} ×${v.n}</span>`).join('')}</div>
 <div class="early"><strong>Frühe Optionen</strong>
 ${[x.units[0],x.units.find(u=>u!==x.units[0]&&u.p<14&&u.items.length)].filter(u=>u?.items.length).map(u=>{
 const h=holders.find(v=>v.target===u.name)
 return `<div>${renderItem(u.items[0].id)} <small>${h?esc(h.name)+' → ':''}${esc(u.name)}</small></div>`}).join('')}</div>
 ${x.units.filter(u=>u.items.length).map(u=>`<div class="unitKit"><h3>${img(u.id,u.name,'tile')} ${esc(u.name)} ${pill('Vorlage')}</h3>
 ${u.items.map(it=>`<div class="equipmentLine"><div>${renderItem(it.id)}<div class="ingredients">${pair(it.id,!tiny)}</div></div>
 <div class="alts">${Coach.substitutes(it.id,u,book()).map((k,i)=>`<div><small>${i+2}.</small>${renderItem(k)}</div>`).join('')}</div></div>`).join('')}</div>`).join('')}`+
 shortNote('Alternativen 2 und 3 sind Schätzungen nach Item-Funktion und gemeinsamen Komponenten. Früh bauen, wenn der geplante Träger das Item später übernehmen kann.')
}
function pivotPage(tiny=false){
 const x=c(),pool=Coach.pivotsFor(x,comps())
 return coachTitle('Strategie wechseln',tiny?'':'Sortiert nach Item-Übereinstimmung (65 %) und gemeinsamen Einheiten (35 %). Die Prozentzahl zeigt den Anteil der Items deiner Vorlage, den die andere Vorlage nutzt.')+
 (pool.length?pool.slice(0,tiny?5:pool.length).map(v=>`<div class="pivotCard">
 <div class="pivotTop">${img(v.b.units[0].id,'','tile')}<div><strong>${esc(v.b.name)}</strong><small>${esc(v.b.style)} · ${v.same.length} gemeinsame Champions</small></div><div class="rate">${Math.round(v.rate*100)} %<small>Items</small></div>${button('pivotTo:'+v.i,tiny?'Öffnen':'Comp öffnen','secondary')}</div>
 <div class="carryOver">${v.kept.map(id=>renderItem(id,false)).join('')||'<small>Keine gemeinsamen Items</small>'}</div>
 ${v.same.length?'<p class="hint">Behalten · '+esc(v.same.map(u=>u.name).join(', '))+'</p>':''}</div>`).join(''):shortNote('Zu dieser Saison sind keine weiteren Vorlagen verfügbar.'))
}
const gradeOrder=['S+','S','A','B','C']
function grades(x){
 return augs().map((a,i)=>{const [g,why]=Coach.rank(a,x,db());return {a,i,g,why}}).sort((a,b)=>gradeOrder.indexOf(a.g)-gradeOrder.indexOf(b.g)||a.a.name.localeCompare(b.a.name,'de'))
}
function augRanks(tiny=false){
 const ranks=grades(c()).filter(r=>!rankFilter||r.g===rankFilter)
 return coachTitle('Augment-Ränge','Einschätzung aus Teammerkmalen, Spielstil und Items. Unklare Effekte bleiben situativ. Keine Siegquoten oder Scan-Daten.')+
 `<div class="gradeTabs">${['',...gradeOrder].map((s,i)=>button('grade:'+i,s||'Alle',rankFilter===s?'current':'')).join('')}</div>
 <div class="rankList">${ranks.map(r=>`<details><summary>${pill(r.g,'grade'+gradeOrder.indexOf(r.g))}${augImg(r.a)}<div><b>${esc(r.a.name)}</b><small>${esc(r.why)}</small></div></summary><p>${esc(r.a.info)}</p></details>`).join('')||shortNote('Keine Treffer in dieser Stufe.')}</div>`
}
function formationSelect(){
 return `<select class="formation" id="formation" aria-label="Aufstellungsvariante">${Coach.formations.map(([label],i)=>`<option value="${i}" ${layoutMode===i?'selected':''}>${esc(label)}</option>`).join('')}${layoutMode===-1?'<option value="-1" selected>Eigene Positionen</option>':''}</select>`
}
const formationHint=()=>Coach.formations[layoutMode]?.[1]||'Manuell angepasste Aufstellung.'

const ecoFields={
 gold:['Startgold',40,0,500],reserve:['Zinsreserve',50,0,100],income:['Einkommen ohne Zins',5,0,50],rounds:['Runden',6,1,20],
 chance:['Chance der Kostenstufe (%)',20,0,100],left:['Zielkopien im Pool',10,0,100],total:['Alle Kopien dieser Stufe',150,1,2000],xp:['Fehlende EP',24,0,200]
}
const wallet=Object.fromEntries(Object.entries(ecoFields).map(([k,f])=>[k,f[1]]))
let targetId=''
function economy(tiny=false){
 const u=c().units.find(u=>u.id===targetId)||c().units[0]
 return coachTitle('Economy','Übungsrechner mit Beispielwerten. Übernimm die Stufenchance aus dem Shop und passe die Poolgröße für den gewählten Champion an.')+
 `<div class="eco"><label>Zielchampion<select id="simTarget">${c().units.map((v,i)=>`<option value="${i}" ${v.id===u.id?'selected':''}>${esc(v.name)} · ${v.cost} G</option>`).join('')}</select></label>
 <div class="ecoInputs">${Object.entries(ecoFields).map(([k,[name,value,min,max]])=>`<label>${name}<input data-eco="${k}" required type="number" min="${min}" max="${max}" step="${k==='chance'?'.1':'1'}" value="${wallet[k]}"></label>`).join('')}</div>
 <div class="ecoResults">${economyOutput()}</div>
 ${button('ecoReset','Beispielwerte zurücksetzen','sub gold')}</div>`
}
function economyOutput(){
 const w=wallet
 if(w.left>w.total)return shortNote('Es können höchstens so viele Zielkopien wie Gesamtkopien verfügbar sein.')
 const target=c().units.find(u=>u.id===targetId)||c().units[0]
 const math=Coach.odds(w),pct=p=>(100*p).toLocaleString('de-DE',{maximumFractionDigits:2})+' %'
 let saved=w.gold
 const forecasts=math.balance.map((balance,i)=>{
  if(i)saved+=w.income+Math.min(5,Math.floor(saved/10))
  return {i,balance,saved}
 })
 const stat=(l,v)=>`<div><small>${l}</small><strong>${v}</strong></div>`
 return `<div class="ecostats">${stat('Treffer je Shop',pct(math.single))}${stat('Ø Gold bis Treffer',math.single?(Math.round(math.expected*10)/10).toLocaleString('de-DE')+' G':'–')}${stat('Levelkauf jetzt',math.xpCost+' G')}${stat('Bei 2 EP pro Runde',math.passive+' Runden')}</div>
 <p class="hint">${esc(target.name)} kostet ${target.cost} G. ${w.gold>=target.cost?'Mit Kaufreserve bleiben '+Math.floor((w.gold-target.cost)/2)+' bezahlte Rolls.':'Für den Kauf fehlt noch Gold.'} Zielwechsel ändern die Beispielwerte nicht.</p>
 <h3>Roll-Strategien</h3>
 ${[['Fast Roll · sofort',math.fast],['Slow Roll · '+w.rounds+' Runden',math.slow]].map(([label,r])=>`<div class="rollBar"><span>${label} · ${r.rolls} Rolls</span><strong>${pct(r.p)}</strong><progress value="${r.p}" max="1"></progress></div>`).join('')}
 <p class="hint">Chance auf mindestens einen Treffer. Fast Roll setzt das Startgold sofort ein. Slow Roll investiert nach jeder Runde den Überschuss über der Reserve. Übrig bleiben ${math.cash} G.</p>
 <details open><summary>Goldentwicklung</summary><table><thead><tr><th>Runde</th><th>Sparen</th><th>Vor Slow Roll</th></tr></thead><tbody>
 ${forecasts.map(v=>`<tr><td>${v.i||'Start'}</td><td>${v.saved} G</td><td>${v.balance} G</td></tr>`).join('')}</tbody></table></details>`+
 shortNote('Modell mit 5 unabhängigen Plätzen, konstantem Pool, 2 Gold pro Roll und 4 EP für 4 Gold. Zins je volle 10 Gold bis 5. Ohne Kaufkosten, Freischaltungen, Serien oder Gratis-Shops.')
}
function ecoInput(e){
 const input=e.target,k=input.dataset.eco
 if(!Object.hasOwn(ecoFields,k))return
 const [,,min,max]=ecoFields[k]
 const out=input.closest('.eco').querySelector('.ecoResults')
 if(input.value===''||!input.validity.valid){out.innerHTML=shortNote('Bitte einen Wert zwischen '+min+' und '+max+' eintragen.');return}
 wallet[k]=Number(input.value)
 for(const d of [document,pip?.document])if(d){
  const node=d.querySelector('[data-eco="'+k+'"]')
  if(node&&node!==input)node.value=wallet[k]
  const box=d.querySelector('.ecoResults')
  if(box)box.innerHTML=d.querySelector('[data-eco]:invalid')?shortNote('Bitte alle markierten Werte korrigieren.'):economyOutput()
 }
}
function miniView(){
 const x=c()
 const tabs=['Board','Shop','Items','Plan','Mehr']
 const glyphs=['hexagon','users','sword','route','layout-grid']
 const head=`<div class="miniHead"><strong>${logo} HexPilot</strong><small>Set ${set} · ${esc(x.style)}</small>${button('exit',ic('x',16),'icon','Schließen')}</div>
 <div class="miniSelect">${badge(x.tier)}<select id="miniComp" aria-label="Comp">${options(idx)}</select></div>
 <div class="miniNav">${tabs.map((v,i)=>button('mini:'+i,ic(glyphs[i],13)+v,mini===i||i===4&&mini>4?'current':'')).join('')}</div><div id="liveNotice">${liveNotice()}</div>`
 let body=''
 if(mini===0){
  const r=Coach.road(x)[stage]
  body=`<div class="miniFlex">${formationSelect()}${button('mirror',ic('flip-horizontal-2',17),'icon','Spiegeln')}</div>
  ${board(true)}<div class="miniFoot">${esc(formationHint())}</div>
  ${button('mini:3','<b>'+r[0]+'</b> '+esc(r[3])+' · Lvl '+r[1]+' · '+r[2]+' G ›','miniGoal')}
  <div class="miniitems">${items()}</div>`
 }else if(mini===1)body=shopping(true)
 else if(mini===2)body=kit(true)
 else if(mini===3)body=timeline(true)+(plan?.note?'<p class="note">'+esc(plan.note)+'</p>':'')
 else{
  const menus=['Augments','Ränge','Pivots','Economy','Konter']
  body=`<div class="subNav">${menus.map((v,i)=>button('mini:'+(i+4),v,mini===i+4?'current':'')).join('')}</div>`
  if(mini===4)body+=autoControl()+scanButtons()+'<div id="miniResults">'+result()+'</div>'
  if(mini===5)body+=augRanks(true)
  if(mini===6)body+=pivotPage(true)
  if(mini===7)body+=economy(true)
  if(mini===8)body+=coachTitle('Mögliche Konter','Vorlagen · keine Lobbydaten')+threats(x).map(v=>`<div class="pivotCard"><div class="pivotTop">${img(v.b.units[0].id,'','tile')}<strong>${esc(v.b.name)}</strong></div>${v.risks.map(r=>`<p><b>${esc(r.tag)}</b> · ${esc(r.adjust)}</p>`).join('')}</div>`).join('')
 }
 return head+'<div class="miniBody">'+body+'</div><label class="opacity">Deckkraft<input type="range" min="55" max="100" value="'+alpha+'" id="alpha"><output>'+alpha+' %</output></label>'
}
function miniInput(e){
 if(e.target.id==='alpha'){
  alpha=Math.max(55,Math.min(100,+e.target.value))
  e.target.nextElementSibling.textContent=alpha+' %'
  localStorage.setItem('hexpilot.alpha',alpha)
  client.opacity(alpha/100)
 }else ecoInput(e)
}
function guideAction(action,value,n,doc){
 switch(action){
 case 'guide':guide=n;break
 case 'stage':stage=n;break
 case 'check':checkOne(n);break
 case 'clearChecks':if(prefs.shopping)delete prefs.shopping[progressKey()];store();break
 case 'grade':rankFilter=gradeOrder[n-1]||'';break
 case 'component':recipeFilter=value==='all'?'':value;break
 case 'recipes':showRecipes=!showRecipes;recipeFilter='';break
 case 'pivotTo':select(n);guide=0;mini=0;tab=0;filter='Alle';search='';window.scrollTo(0,0);break
 case 'ecoReset':for(const [k,v] of Object.entries(ecoFields))wallet[k]=v[1];break
 case 'versions':checkVersion(true);return true
 case 'upgrade':client.upgrade().then(ok=>{if(!ok)toast('Download konnte nicht geöffnet werden.')});return true
 default:return false
 }
 render()
 if(action==='guide'||action==='pivotTo')window.scrollTo(0,0)
 if(doc!==document&&['pivotTo','recipes','grade'].includes(action))doc.querySelector('.miniBody').scrollTop=0
 return true
}
document.addEventListener('input',ecoInput)


let versionState=null
function versionPanel(){
 const v=versionState
 const status=!v?'Prüfung läuft …':v.error?'GitHub derzeit nicht erreichbar.':v.current?'Kein neueres Release.':'Version '+v.v+' verfügbar'
 return `<div class="versionBox"><strong>HexPilot 1.4.0</strong><p>${esc(status)}</p>
 ${v?.url?'<details open><summary>Änderungen</summary><p>'+esc(v.notes||'Keine Versionshinweise.')+'</p></details>'+button('upgrade',v.direct?'Herunterladen':'Release öffnen','primary'):''}
 ${v?button('versions','Auf Updates prüfen','secondary'):''}</div>`
}
async function checkVersion(manual=false){
 versionState=null
 if($('#updates'))$('#updates').innerHTML=versionPanel()
 const v=versionState=await client.versions().catch(()=>({error:true}))
 if($('#updates'))$('#updates').innerHTML=versionPanel()
 $('#versionAlert').innerHTML=v?.url?button('sources',ic('refresh-cw',15)+' HexPilot '+esc(v.v)+' verfügbar · Änderungen ansehen','sub gold'):''
 if(manual&&v.error)toast('GitHub ist derzeit nicht erreichbar.')
}

