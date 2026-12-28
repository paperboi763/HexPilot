'use strict'
const $=q=>document.querySelector(q),esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const ic=(k,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]||icons.gem}</svg>`
const logo=`<svg viewBox="0 0 40 42" width="36" height="38" fill="currentColor" aria-hidden="true"><path d="M20 0 38 10 31 14 20 8 9 14 2 10Z M2 13 9 17 9 25 16.5 29.5 16.5 38 2 29Z M38 13 31 17 31 25 23.5 29.5 23.5 38 38 29Z M20 12 27 16 20 26 13 16Z"/></svg>`
const pic=id=>pictures[id]?'data:image/webp;base64,'+pictures[id]:bonusArt[id]||remote[id]||''
const img=(id,alt='',cls='')=>pic(id)?`<img class="${cls}" alt="${esc(alt)}" src="${pic(id)}" draggable="false">`:ic('hexagon',28)
const button=(act,html,cls='',hint='')=>`<button type="button" class="${cls}" data-do="${act}" ${hint?'title="'+esc(hint)+'" aria-label="'+esc(hint)+'"':''}>${html}</button>`
const link=(url,txt)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${txt} ${ic('arrow-up-right',14)}</a>`
const norm=s=>String(s).toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[^a-z0-9+]/g,'')
const sets={19:'Prismatic Tour',18:'Enchanting Wilds',17:'Space Gods',16:'Lore & Legends'}
const tabs=[['layout-grid','Meta-Comps'],['gem','Augments'],['swords','Konter'],['book-marked','Strategien']]
let prefs={set:19,favorites:[],plans:[],last:{}}
try{Object.assign(prefs,JSON.parse(localStorage.getItem('hexpilot.v1')||'{}'))}catch{}
let set=prefs.set,idx=prefs.last[set]||0,tab=0,filter='Alle',search='',pos=[],picked=-1,enemy=idx===0?1:0,plan=null,pip=null,mini=0,matches=[],status='',busy=false,augQ='',toastTimer
const comps=()=>data[set]?.comps||[],c=()=>plan?.copy||comps()[idx],augs=()=>data[set]?.aug||[],liked=i=>prefs.favorites.includes(comps()[i].source)
function toast(msg){$('#toast').textContent=msg;$('#toast').className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').className='',2600)}
function store(){try{localStorage.setItem('hexpilot.v1',JSON.stringify(prefs))}catch{toast('Speicher gesperrt. Änderungen gelten nur für diese Sitzung.')}}
function reset(){layoutMode=0;pos=c().units.map(x=>x.p);picked=-1}
function select(i){stage=0;showRecipes=false;rankFilter='';recipeFilter='';targetId="";idx=i;plan=null;reset();prefs.last[set]=idx;prefs.selected??={};prefs.selected[set]=comps()[idx].source;ensureEnemy(true);store()}
function switchSet(n){resetDetection();set=prefs.set=n;search='';filter='Alle';matches=[];status='';augQ='';enemy=0;select(Math.max(0,comps().findIndex(x=>x.source===prefs.selected?.[n])))}
function head(){
 $('#top').innerHTML=`<div class="topin"><button data-do="tab:0" class="brand">${logo}<b>Hex<span>Pilot</span></b></button><nav>${tabs.map(([icon,t],i)=>button('tab:'+i,ic(icon)+t,tab===i?'on':'')).join('')}</nav><div class="controls"><label class="picker">Set ${set} ${ic('chevron-down',16)}<select aria-label="Set auswählen" id="set">${Object.keys(data).map(Number).sort((a,b)=>b-a).map(n=>`<option value="${n}" ${n==set?'selected':''}>Set ${n} · ${sets[n]}</option>`).join('')}</select></label>${button('sources',ic('settings',19),'icon','Einstellungen & Quellen')}${button('overlay',ic('picture-in-picture-2',19)+'<span>'+(pip?'Overlay aktiv':'Overlay starten')+'</span>','primary','Overlay starten')}</div></div>`
}
const title=(i,t,more='')=>`<div class="section"><h2>${ic(i,20)}${t}</h2>${more}</div>`
const badge=t=>`<span class="rank tier${t}">${t}</span>`
const style=x=>ic(x.style.includes('Reroll')?'refresh-cw':'zap',14)+esc(x.style)
const input=(id,placeholder,val)=>`<div class="search">${ic('search',18)}<input autocomplete="off" type="search" id="${id}" value="${esc(val)}" placeholder="${placeholder}" aria-label="${placeholder}">${id=='find'?'<kbd>/</kbd>':''}</div>`
function aside(){
 return `<aside><div class="asidehead"><h1>Meta-Comps</h1>${stamp()}</div>${input('find','Comp oder Champion suchen',search)}<div class="filters">${['Alle','S','A','B','C','D','Fav'].map(t=>button('filter:'+t,t==='Fav'?ic('star',16):t,(filter===t?'chosen ':'')+'f'+t,t==='Fav'?'Favoriten':t==='Alle'?'Alle Tiers':'Tier '+t)).join('')}</div><div class="scroll" id="list"></div></aside>`
}
function list(){
 const q=norm(search)
 $('#list').innerHTML=comps().map((x,i)=>{
 if(filter==='Fav'?!liked(i):filter!=='Alle'&&x.tier!==filter)return ''
 if(q&&!norm([x.name,x.style,x.original,...x.units.map(u=>u.name)].join(' ')).includes(q))return ''
 return `<div class="entry ${i===idx?'active':''}">${button('choose:'+i,badge(x.tier)+img(x.units[0].id,'','avatar')+`<span class="entext"><b>${esc(x.name)}</b><small>${style(x)}</small></span>`,'pick')}${button('fav:'+i,ic('star',17),'star icon '+(liked(i)?'yes':''),liked(i)?'Aus Favoriten entfernen':'Als Favorit markieren')}</div>`}).join('')||`<div class="empty">${filter==='Fav'&&!q?'Markiere Comps mit dem Stern.':'Keine passende Comp gefunden.'}${button('clear','Alle anzeigen','sub')}</div>`
}
function hero(){
 const x=c()
 return `<div class="hero panel">${img(pic(x.art)?x.art:x.units[0].id,'','art')}<div class="scrim"></div><div class="heroCopy"><div class="kicker"><b class="tier${x.tier}">${x.tier}-Tier</b><span>${style(x)}</span>${x.difficulty?`<span>${ic('chart-no-axes-column-increasing',16)}${esc(x.difficulty)}</span>`:''}</div><h1>${esc(x.name)}</h1><div class="actions">${button('edit',ic(plan?'pencil':'bookmark',16)+(plan?'Strategie bearbeiten':'Strategie speichern'),'primary')}${button('counter',ic('swords',16)+'Konter','secondary')}</div></div>${button('fav:'+idx,ic('star',20),'icon star heroStar '+(liked(idx)?'yes':''),'Favorit umschalten')}</div>`
}
function board(tiny=false,unit=c().units,positions=pos){
 return `<div class="board ${tiny?'tiny':''}">${[0,1,2,3].map(r=>`<div class="row">${Array.from({length:7},(_,k)=>{
 let p=r*7+k,u=unit[positions.indexOf(p)],name=u?u.name+(u.stars>1?' · '+u.stars+' Sterne':'')+' '+u.items.map(j=>j.name).join(' · '):'Feld '+(p+1)
 let body=`<div class="hex ${u?'full cost'+u.cost:''}"><div>${u?img(u.id):''}</div></div>${u?`<span class="unitname">${esc(u.name)}</span>${u.stars>1?'<span class="stars">'+'★'.repeat(u.stars)+'</span>':''}<div class="worn">${u.items.map(j=>img(j.id,j.name)).join('')}</div>`:''}`
 return tiny?`<div class="cell" title="${esc(name)}">${body}</div>`:button('cell:'+p,body,'cell '+(picked===p?'selected':''),name)
 }).join('')}</div>`).join('')}</div>`
}
function field(){
 let changed=pos.some((v,i)=>c().units[i].p!==v)
 return `<section class="panel field">${title('hexagon','Aufstellung',`<div class="tools">${changed||picked!==-1?button('reset',ic('rotate-ccw',16),'icon','Original wiederherstellen'):''}${button('mirror',ic('flip-horizontal-2',16)+'Spiegeln','sub')}</div>`)}<div class="arena">${board()}</div><div class="bfoot">${formationSelect()}<span>${picked>-1?'Zielfeld wählen':esc(formationHint())}</span></div></section>`
}
function items(x=c()){
 return x.units.filter(u=>u.items.length).sort((a,b)=>a===x.units[0]?-1:b===x.units[0]?1:b.items.length-a.items.length).map((u,i)=>`<div class="gear">${img(u.id,'','portrait cost'+u.cost)}<div><b>${esc(u.name)}</b><div class="itemline">${u.items.map(j=>button('item:'+j.id,img(j.id,j.name),'item',j.name)).join('')}</div></div></div>`).join('')||'<p>Keine Items in der Vorlage.</p>'
}
function steps(x){
 let rr=x.style.startsWith('Reroll'),lvl=+x.style.at(-1),carry=x.units[0],tank=x.units.find(u=>u!==carry&&u.items.length>1&&u.p<14),a=carry.items[0]?.name
 return [[rr?'Paare sammeln':'Gold aufbauen',rr?`Sammle ${carry.name} und günstige Paare. Halte die Zinsgrenzen, solange dein Board stabil ist.`:`Spiele deine stärksten 2-Sterne-Einheiten. ${a?'Ein früher Träger für '+a+' hält die Items für '+carry.name+'.':'Spare Gold für Level '+lvl+'.'}`],[rr?'Auf Level '+lvl+' rollen':'Front stabilisieren',rr?`Rolle Gold über 50 für ${carry.name}. Bei wenig Leben früher investieren.`:`Baue auf Level 6 und 7 eine stabile Front auf. ${tank?'Plane Tank-Items für '+tank.name+' ein.':'Halte Gold für den Levelaufstieg zurück.'}`],[rr?'Board ausbauen':'Level '+lvl+' erreichen',rr?`Sobald ${carry.name} drei Sterne hat, investiere in Level und ergänze fehlende Synergien.`:`Suche auf Level ${lvl} nach ${carry.name}${tank?' und '+tank.name:''}. Verbessere zuerst deine Kerntruppe auf zwei Sterne.`]]
}
function picks(x){return grades(x).slice(0,3).map(r=>r.a)}
const augImg=a=>pic(a.img)?img(a.img,'','augimg'):`<div class="augimg">${ic('gem',22)}</div>`
function detail(){
 let x=c()
 const top=(plan?`<div class="snapshot">${ic("bookmark",15)} Gespeicherte Strategie · ${esc(plan.name)} ${button("choose:"+idx,"Zur Meta-Liste","sub")}</div>`:"")+hero()+guideTabs();if(guide)return top+guidePanel();return top+riskStrip(x)+`<div class="cols" id="cols">${field()}<section class="panel equipment">${title('sword','Kern-Items')}<div class="gears">${items()}</div></section></div>
 <section class="panel plan">${title('route','Spielplan',button('tab:1',ic('scan-line',16)+'Augments scannen','sub gold'))}<div class="phases">${steps(x).map(([a,b],i)=>`<div><small>PHASE 0${i+1}</small><h3>${esc(a)}</h3><p>${esc(b)}</p></div>`).join('')}</div>${x.tip?`<div class="tip">${ic('sparkles',17)} ${esc(x.tip)}</div>`:''}${plan?.note?`<div class="note">${esc(plan.note)}</div>`:''}</section>
 <section class="panel rec">${title('gem','Augment-Ideen')}<div class="recrow">${picks(x).map(a=>button('aug:'+augs().indexOf(a),augImg(a)+esc(a.name),'secondary')).join('')}</div></section>
 <footer>${link('https://www.metatft.com/pro-comps?comp='+x.source,'Sologesang · MetaTFT')} ${button('sources','Datenquellen & Hinweise','sub')}</footer>`
}
function render(){
 head()
 let y=$('#list')?.scrollTop||0, left=$('#list')?.scrollLeft||0
 $('#main').className=tab===0?'layout':'page'
 $('#main').innerHTML=tab===0?aside()+'<article>'+detail()+'</article>':[null,augPage,counters,plans][tab]()
 if(tab===0){list();$('#list').scrollTop=y;$('#list').scrollLeft=left}
 if(tab===1)drawAugs()
 updatePip()
}
function repaint(){if(!c())return;if(tab===0&&$('.field'))$('.field').outerHTML=field();updatePip()}
function modal(name,body){
 let d=$('#modal')
 d.innerHTML=`<div class="section"><h2>${esc(name)}</h2>${button('close',ic('x'),'icon','Schließen')}</div>`+body
 if(!d.open)d.showModal()
}
function sources(){
 modal('Einstellungen & Quellen',`<div id="sync">${settingsPanel()}</div><p>Set ${set} · ${sets[set]} · ${comps().length} Comps</p>
 <h3>Datengrundlage</h3><p>${link('https://www.metatft.com/pro-comps','MetaTFT Pro Comps')} von Sologesang liefert Tiers, Startaufstellungen, Items und Spielweisen. Die App aktualisiert die Daten im Hintergrund und speichert den letzten Stand lokal.</p>
 <p>${link('https://docs.google.com/spreadsheets/d/e/2PACX-1vQXGfKXwmtXV3JXkkvFW9kcvXtWdEpXq-5uohygcek-qM19CvuWTZYf5VwrgXqwMBVLhVomP0yp_jEZ/pubhtml','Sologesangs Tabelle')} enthält Set 16 PBE. Der erstgenannte Carry ist der Hauptcarry. Level 8 bei 4-2 und Level 9 bei 5-1 sind dort Richtwerte für Push-Comps.</p>
 <p>${link('https://tftactics.gg/tierlist/team-comps/','TFTactics')} und ${link('https://tftacademy.com/tierlist/comps','TFT Academy')} zum Vergleich. Namen, Bilder und Texte aus ${link('https://developer.riotgames.com/docs/lol#data-dragon','Riot Data Dragon')} und ${link('https://raw.communitydragon.org/','CommunityDragon')}. Splash-Art ist illustrativ, Skins können abweichen.</p>
 <p>Rezepte und Rollen basieren auf Set 19, Patch 19.2. Fahrpläne, Alternativen, Augment-Ränge und Konter sind eigene Richtwerte. Die App prüft beim Start das neueste öffentliche Release auf GitHub. Die Erkennung gibt keine automatischen Spielanweisungen. ${link('https://developer.riotgames.com/docs/tft','Riot-Richtlinien')}</p>
 <h3>Lokale Daten</h3><p>Favoriten und Strategien liegen lokal in diesem Client. Screenshots werden nur lokal ausgewertet. Nutze TFT im randlosen Fenster. Strategien mit gespeicherter Aufstellung kannst du per JSON übertragen. Daten- und Bildanbieter sehen beim Abruf technisch erforderliche Verbindungsdaten.</p>
 <div class="actions">${button('export',ic('download')+'Exportieren','secondary')}${button('import',ic('file-up')+'Importieren','secondary')}</div>
 <p class="fine">HexPilot ist ein unabhängiges Fanprojekt und wird von Riot Games weder unterstützt noch gesponsert. Teamfight Tactics und die verwendeten Spielgrafiken gehören Riot Games. OCR mit Tesseract.js, Icons von Lucide, Schriften Inter und Space Grotesk.</p>`)
}
function options(n){return comps().map((x,i)=>`<option value="${i}" ${n===i?'selected':''}>${x.tier} · ${esc(x.name)} · ${esc(x.style)}</option>`).join('')}
function enemyOptions(n){
 return comps().map((x,i)=>x.source===c().source?'':`<option value="${i}" ${n===i?'selected':''}>${x.tier} · ${esc(x.name)} · ${esc(x.style)}</option>`).join('')
}
function ensureEnemy(force=false){
 if(!c())return
 if(force||!comps()[enemy]||comps()[enemy].source===c().source)enemy=opponents(c())[0]?.i??-1
}
function matchNotes(a,b){
 const carry=b.units[0],tank=b.units.find(u=>u.items.length>=2&&u.p<14&&u!==carry)
 let conflict=a.units.filter(u=>b.units.some(v=>v.id===u.id)).map(u=>u.name),melee=carry.p<14
 let ids=carry.items.map(j=>j.id).join(' '),ap=/Jeweled|Rabadon|Archangel|Nashor|Gunblade|Mana|VoidStaff|BlueBuff/i.test(ids)
 let physical=/Infinity|Deathblade|LastWhisper|Bloodthirster|Kraken|EdgeOfNight|Sterak/i.test(ids)
 let defenses=physical?'Rüstung':ap?'Magieresistenz':'Leben und gemischte Resistenzen'
 let answer=/Bloodthirster|HandOfJustice|Gunblade/.test(ids)?'Heilungsreduktion durch Sonnenfeuer-Umhang oder Morellonomikon begrenzt die Heilung im längeren Kampf.':/GuinsoosRageblade/.test(ids)?'Mit Guinsoos Wutklinge wächst das Angriffstempo im Laufe des Kampfs. Früher Druck auf die Front verkürzt die Zeit zum Aufbauen.':/LastWhisper/.test(ids)?'Letzter Atemzug senkt Rüstung. Zusätzliches Leben auf der Front bleibt wertvoll.':tank?'Gegen '+tank.name+' hilft Resistenzsenkung passend zu deinem eigenen Carry.':'Verteile deine Tank-Items zuerst auf die stärkste Frontfigur.'
 let notes=[
 ['target','Positionierung',melee?`${carry.name} startet vorne. Stelle einen robusten Tank in den Weg und halte ${a.units[0].name} aus dem direkten Nahkampf heraus.`:`${carry.name} steht ${carry.p%7<3?'links':carry.p%7>3?'rechts':'mittig'} in der Vorlage. Verteile deine Einheiten gegen Flächenschaden und vermeide eine freie Angriffslinie auf ${a.units[0].name}.`],
 ['shield','Defensive',`Die Items von ${carry.name} sprechen für ${defenses}. ${answer}`],
 ['users','Umkämpfte Picks',conflict.length?`Beide Teams nutzen ${conflict.join(', ')}. Prüfe vor einem teuren Reroll, wie viele Kopien bereits im Umlauf sind.`:'Keine gemeinsamen Einheiten in den beiden Vorlagen. Die Kerntruppen können unabhängig gesammelt werden.']]
 return notes
}
function counters(){
 ensureEnemy()
 if(!comps()[enemy])return '<p>Für dieses Set ist keine zweite Aufstellung verfügbar.</p>'
 const a=c(),b=comps()[enemy],notes=matchNotes(a,b)
 return `<div class="pageTitle"><h1>Konter</h1><p>Planung vor dem Spiel · Set ${set} · Keine Live-Lobbydaten</p></div>${riskPanel(a,enemy)}<div class="versus">${[a,b].map((x,i)=>`<section class="panel"><label>${i?'Gegnerische Comp':'Deine Comp'}<select id="${i?'enemy':'own'}">${i?enemyOptions(enemy):options(idx)}</select></label>${board(true,x.units,i?x.units.map(v=>v.p):pos)}</section>`).join('')}</div>
 <div class="advice">${notes.map(([icon,t,p])=>`<section class="panel">${title(icon,t)}<p>${esc(p)}</p></section>`).join('')}</div><footer>Eigene Einschätzung ohne Matchup-Statistik ${button('tab:0','Zur Aufstellung '+ic('arrow-right',16),'sub')}</footer>`
}
function edit(fresh=false){
 const v=fresh?null:plan
 modal(v?'Strategie bearbeiten':'Strategie speichern',`<form id="edit"><label>Name<input name="name" required maxlength="70" value="${esc(v?.name||c().name)}"></label><label>Notizen<textarea name="note" maxlength="1600" rows="5" placeholder="Items, Alternativen und eigene Ziele …">${esc(v?.note)}</textarea></label><p>Set ${set} · ${esc(c().name)} · Die aktuelle Aufstellung wird mitgespeichert.</p><div class="actions"><button class="primary">${ic('save')}Speichern</button>${v?button('copy','Als Kopie','secondary'):''}</div></form>`)
 $('#edit').onsubmit=e=>{e.preventDefault();savePlan(v)}
}
function savePlan(v){
 const f=new FormData($('#edit')),name=f.get('name').trim()
 if(!name)return
 plan={id:v?.id||Date.now(),set,idx,copy:structuredClone(c()),name,note:f.get('note'),pos:[...pos]}
 prefs.plans=[plan,...prefs.plans.filter(p=>p.id!==plan.id)]
 store();$('#modal').close();render();toast('Strategie gespeichert')
}
function plans(){
 return `<div class="pageTitle"><h1>Strategien</h1><p>Deine gespeicherten Comps, Positionen und Notizen aus allen Sets.</p></div><div class="actions">${button('new',ic('plus')+'Aktuelle Comp speichern','primary')}${button('tab:0','Zu den Meta-Comps','secondary')}</div><div class="saved">${prefs.plans.map(p=>{
 let x=p.copy||bundled[p.set]?.comps[p.idx];if(!x)return ''
 return `<section class="panel"><div class="section">${img(x.units[0].id,'','avatar')}<div><h2>${esc(p.name)}</h2><p>Set ${p.set} · ${esc(x.name)}</p></div></div><div class="note">${esc(p.note||x.style)}</div><div class="actions">${button('load:'+p.id,'Öffnen '+ic('arrow-right',15),'secondary')}${button('remove:'+p.id,ic('trash-2',17),'icon','Strategie löschen')}</div></section>`}).join('')||`<div class="empty panel">${ic('book-marked',36)}<h2>Noch keine Strategien</h2>Speichere eine Comp mit deinen Positionen und Notizen.</div>`}</div>`
}
function file(accept,cb){
 const el=document.createElement('input');el.type='file';el.accept=accept;el.onchange=()=>{if(el.files[0])cb(el.files[0])};el.click()
}
function restore(){file('application/json,.json',async f=>{
 try{
 let input=JSON.parse(await f.text())
 if(!Array.isArray(input.plans)||!Array.isArray(input.favorites))throw Error()
 let imported=input.plans.map((p,i)=>{
 const copy=safeCopy(p.copy||bundled[p.set]?.comps[p.idx])
 if(!Number.isInteger(p.set)||p.set<1||p.set>99||!Number.isInteger(p.idx)||!Array.isArray(p.pos)||copy.units.length!==p.pos.length||p.pos.some(k=>!Number.isInteger(k)||k<0||k>27)||new Set(p.pos).size!==p.pos.length)throw Error()
 return {id:Date.now()+i,set:p.set,idx:p.idx,copy,name:String(p.name).slice(0,70),note:String(p.note||'').slice(0,1600),pos:p.pos}
 })
 prefs.plans.unshift(...imported);prefs.favorites=[...new Set([...prefs.favorites,...input.favorites.filter(x=>typeof x==='string')])];store();tab=3;$('#modal').close();render();toast('Daten hinzugefügt')
 }catch{toast('Ungültige HexPilot-Datei')}
})}
function scanButtons(){
 return `<div class="actions">${button('capture',ic('scan-line')+'Fenster scannen','primary')}${button('upload',ic('upload')+'Screenshot','secondary')}</div>`
}
function augCard(a){return `<div class="acard">${augImg(a)}<div><h3>${esc(a.name)}</h3><small>${esc(a.en)}</small><p>${esc(a.info)}</p></div></div>`}
function result(){
 return `<div class="status" role="status">${busy?ic('refresh-cw',16):''}${esc(status)}</div>${matches.length?'<div class="detected">'+staticCards()+'</div>':''}${iconResults()}`
}
function augPage(){
 return `<div class="pageTitle"><h1>Augments</h1><p>Erkenne deutsche und englische Augment-Namen oder suche im Katalog von Set ${set}.</p></div>
 <section class="scanner panel">${title('scan-line','Erkennung im Spiel')}
 ${autoControl()}<p>Für eine Einzelprüfung kannst du ein Fenster oder einen Screenshot auswählen.</p>${scanButtons()}<div id="result">${result()}</div></section>
 <div class="section augtop"><h2>Katalog · ${augs().length}</h2>${input('afind','Name oder Beschreibung',augQ)}</div><div id="agrid"></div>`
}
function drawAugs(){
 const q=norm(augQ),all=augs().filter(a=>!q||norm(a.name+' '+a.en+' '+a.info).includes(q))
 $('#agrid').innerHTML=all.map(a=>augCard(a)).join('')||'<p>Keine passenden Augments gefunden.</p>'
}
function updateScan(){
 if($('#result'))$('#result').innerHTML=result()
 document.querySelectorAll('[data-do=capture],[data-do=upload]').forEach(x=>x.disabled=busy)
 if(!pip||pip.closed)return
 const d=pip.document
 const badge=d.querySelector('#liveNotice')
 if(badge)badge.innerHTML=liveNotice()
 const sourceBar=d.querySelector('.sourceBar')
 if(sourceBar)sourceBar.outerHTML=linkedControls()
 const results=d.querySelector('#miniResults')
 if(results){
  const expanded=Array.from(results.querySelectorAll('details[open]'),el=>el.dataset.aug)
  results.innerHTML=result()
  results.querySelectorAll('details').forEach(el=>{el.open=expanded.includes(el.dataset.aug)})
  d.querySelectorAll('[data-do=capture],[data-do=upload]').forEach(x=>x.disabled=busy)
  const auto=d.querySelector('.autoPanel')
  if(auto)auto.outerHTML=autoControl()
 }
}
const bytes=k=>Uint8Array.from(atob(ocrData[k]),ch=>ch.charCodeAt(0))
let engine
async function getEngine(){
 if(!engine){
 // Tesseract 6 reads objects during loadLanguage but expects codes at initialize.
 const initCodes = `self.addEventListener('message',({data:m})=>{
 if(m.action==='initialize' && Array.isArray(m.payload.langs))
 m.payload.langs=m.payload.langs.map(v=>v.code||v)
 });`
 let workerPath=URL.createObjectURL(new Blob([initCodes,bytes('core'),'\n;',bytes('worker')],{type:'text/javascript'}))
 const creating=Tesseract.createWorker(['deu','eng'].map(code=>({code,data:bytes(code)})),1,{workerPath,workerBlobURL:false,cacheMethod:'none',errorHandler:e=>console.warn(e)})
 engine=creating.then(async w=>{
  await w.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:'220'})
  return w
 }).finally(()=>URL.revokeObjectURL(workerPath))
 const current=engine
 current.catch(()=>{if(engine===current)engine=null})
 }
 return engine
}
function distance(a,b){
 let v=Array.from({length:b.length+1},(_,i)=>i)
 for(let i=1;i<=a.length;i++){
 let prev=v;v=[i];for(let j=1;j<=b.length;j++)v.push(Math.min(prev[j]+1,v[j-1]+1,prev[j-1]+(a[i-1]!==b[j-1])))
 }
 return v[b.length]
}
function parseText(s){
 let scores=new Map()
 for(let raw of s.split('\n')){
 let line=norm(raw);if(line.length<4||line.length>45)continue
 let best=.78,id=-1
 augs().forEach((a,i)=>{for(let nm of [a.name,a.en]){
 const n=norm(nm);if(Math.abs(n.length-line.length)>Math.max(n.length,line.length)*.22||n.length<4)continue
 const score=n===line?1:line.length<=5?0:1-distance(line,n)/Math.max(line.length,n.length)
 if(score>best){id=i;best=score}
 }})
 if(id!==-1)scores.set(id,Math.max(scores.get(id)||0,best))
 }
 return [...scores].sort((a,b)=>b[1]-a[1]).slice(0,3).map(v=>v[0])
}
async function scan(f){
 if(busy||autoWorking){toast('Erkennung läuft bereits');return}
 resetDetection()
 busy=true;matches=[];status=f?'Bild wird geladen …':'Fenster auswählen …';updateScan()
 const active=set,startCycle=cycle
 let stream,bmp
 try{
 bmp=await createImageBitmap(f)
 const iconsFound=detectIcons(bmp).catch(()=>[])
 status='Lokale Texterkennung läuft …';updateScan()
 let canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
 const scale=Math.min(2,2200/bmp.width,1700/bmp.height)
 canvas.width=bmp.width*scale;canvas.height=bmp.height*scale
 ctx.drawImage(bmp,0,0,canvas.width,canvas.height)
 let im=ctx.getImageData(0,0,canvas.width,canvas.height),d=im.data
 for(let i=0;i<d.length;i+=4){let l=d[i]*.32+d[i+1]*.58+d[i+2]*.1;d[i]=d[i+1]=d[i+2]=Math.min(255,Math.max(0,(206-l)*4))}
 ctx.putImageData(im,0,0)
 let timer
 const w=await Promise.race([getEngine(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),25000)})]).finally(()=>clearTimeout(timer))
 let text=(await w.recognize(canvas)).data.text
 let hit=parseText(text)
 if(hit.length<3){
 ctx.drawImage(bmp,0,0,canvas.width,canvas.height)
 hit=parseText(text+'\n'+(await w.recognize(canvas)).data.text)
 }
 const found=await iconsFound
 if(active===set&&startCycle===cycle){mergeDetections(hit,found);status=matches.length||visibleIcons.length?'Mögliche Treffer · Bitte mit den angezeigten Namen abgleichen.':'Keine eindeutigen Treffer. Schneide das Bild auf die Namen zu oder nutze die Suche.'}
 }catch(e){
 status=e.name==='NotAllowedError'?'Freigabe abgebrochen oder nicht erlaubt.':f?'Bild konnte nicht gelesen werden. Bitte PNG oder JPG verwenden.':'Aufnahme nicht möglich. Nutze einen Screenshot oder starte den Scan im Hauptfenster.'
 if(engine&&e.message==='timeout')engine=null
 }finally{stream?.getTracks().forEach(t=>t.stop());bmp?.close();busy=false;updateScan();settle()}
}
function createOverlay(){
 pip=window.open('about:blank','hexpilot-mini','popup,width=414,height=640')
 if(!pip){toast('Overlay konnte nicht geöffnet werden.');return}
 let d=pip.document;d.title='HexPilot Overlay'
 let s=d.createElement('link');s.rel='stylesheet';s.href=new URL('style.css',location.href).href;d.head.append(s);let g=s.cloneNode();g.href=new URL('guide.css',location.href).href;d.head.append(g);d.body.className='compact'
 d.addEventListener('click',click);d.addEventListener('change',change)

 d.addEventListener('pointerdown',e=>{if(!e.target.closest('.choiceBox'))d.querySelectorAll('.choiceList').forEach(l=>l.hidden=true)})
 d.addEventListener('input',miniInput);client.opacity(alpha/100);head();updatePip()
}
function updatePip(){
 if(!pip||pip.closed)return
 let d=pip.document
 let y=d.querySelector('.miniBody')?.scrollTop||0
 d.body.innerHTML=miniView();overlaySelects(d)
 d.querySelector('.miniBody').scrollTop=y
 d.querySelectorAll('[data-do=capture],[data-do=upload]').forEach(x=>x.disabled=busy)
}
function documentPictureInPictureAvailable(){return true}
function change(e){
 let id=e.target.id,n=+e.target.value
 if(id==='formation'&&n>=0&&n<=5){layoutMode=n;pos=Coach.arrange(c().units,n);picked=-1;repaint();return}
 if(id==='simTarget'){targetId=c().units[n]?.id;render();return}
 if(id==='autoscan'){setAutomatic(e.target.checked);return}
 if(id==='login'){
 const on=e.target.checked;client.login(on).then(actual=>{if(actual!==on)$('#sync').insertAdjacentHTML('beforeend','<p class="warn">Autostart konnte nicht geändert werden. Bitte prüfe die Anmeldeobjekte.</p>')});return
 }
 if(id==='set'){switchSet(n);if($('#list'))$('#list').scrollTo(0,0)}
 else if(id==='own'||id==='miniComp'){select(n)}
 else if(id==='enemy'){if(comps()[n]&&comps()[n].source!==c().source)enemy=n}
 else return
 render()
 if(tab===0)$('#list .active')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function move(p,q){layoutMode=-1;pos=pos.map(v=>v===p?q:v===q?p:v);picked=-1;repaint()}
function click(e){
 const b=e.target.closest('[data-do]');if(!b)return
 const [action,value]=b.dataset.do.split(':'),n=Number(value)
 if(overlayAction(action,n,b))return
 if(guideAction(action,value,n,b.ownerDocument))return
 let scroll=false
 switch(action){
 case 'close':$('#modal').close();return
 case 'tab':if(n===2&&tab!==2)ensureEnemy(true);tab=n;picked=-1;scroll=true;break
 case 'risk':enemy=n;tab=2;scroll=true;break
 case 'alternative':guide=0;select(n);tab=0;search='';filter='Alle';scroll=true;break
 case 'counter':ensureEnemy(true);tab=2;scroll=true;break
 case 'choose':select(n);scroll=true;break
 case 'filter':filter=value;$('#list').scrollTop=0;break
 case 'fav':prefs.favorites=liked(n)?prefs.favorites.filter(v=>v!==comps()[n].source):[...prefs.favorites,comps()[n].source];store();break
 case 'clear':filter='Alle';search='';break
 case 'cell':if(picked>=0)move(picked,n);else if(pos.includes(n)){picked=n;repaint()}return
 case 'mirror':layoutMode=layoutMode===0?5:layoutMode===5?0:-1;pos=pos.map(p=>p+6-2*(p%7));picked=-1;repaint();return
 case 'reset':reset();repaint();return
 case 'sources':sources();return
 case 'edit':edit();return
 case 'new':edit(true);return
 case 'copy':savePlan(null);return
 case 'load':{const v=prefs.plans.find(p=>p.id===n);if(!data[v.set]){data[v.set]={comps:[v.copy],aug:[]};sets[v.set]='Eigene Strategie'}switchSet(v.set);select(Math.max(0,comps().findIndex(x=>x.source===v.copy.source)));guide=0;layoutMode=-1;plan=v;pos=[...v.pos];tab=0;scroll=true;break}
 case 'remove':modal('Strategie löschen?',`<p>${esc(prefs.plans.find(v=>v.id===n).name)} wird aus deinem Browser entfernt.</p><div class="actions">${button('delete:'+n,'Löschen','primary')}${button('close','Abbrechen','secondary')}</div>`);return
 case 'delete':prefs.plans=prefs.plans.filter(v=>v.id!==n);if(plan?.id===n){plan=null;reset()}store();$('#modal').close();break
 case 'export':{const a=document.createElement('a');a.download='HexPilot-Strategien.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(prefs)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return}
 case 'import':restore();return
 case 'item':{const item=c().units.flatMap(u=>u.items).find(i=>i.id===value);if(!item)return
 if(e.target.ownerDocument!==document){b.title=item.name;let z=b.ownerDocument.querySelector('.miniinfo');if(!z){z=b.ownerDocument.createElement('p');z.className='miniinfo';b.ownerDocument.body.append(z)}z.textContent=item.name;return}
 modal(item.name,img(item.id,item.name,'avatar')+`<p>In ${esc(c().name)} für ${esc(c().units.filter(u=>u.items.some(i=>i.id===value)).map(u=>u.name).join(', '))} vorgesehen.</p>`);return}
 case 'aug':modal('Augment',augCard(augs()[n]));return
 case 'overlay':openOverlay();return

 case 'exit':pip?.close();return
 case 'sync':b.disabled=true;client.refresh().then(state);return
 case 'capture':chooseWindow();return
 case 'shot':$('#modal').close();file('image/*',scan);return
 case 'upload':file('image/*',scan);return
 }
 render()
 if(scroll)window.scrollTo(0,0)
 if(action==='load')$('#list .active')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
document.addEventListener('click',click)
document.addEventListener('change',change)
document.addEventListener('input',e=>{
 if(e.target.id==='find'){search=e.target.value;list();$('#list').scrollTop=0}
 if(e.target.id==='afind'){augQ=e.target.value;drawAugs()}
})
document.addEventListener('keydown',e=>{
 if($('#modal').open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return
 if(e.key==='/'&&$('#find')){e.preventDefault();$('#find').focus()}
 if(e.key==='Escape'){picked=-1;repaint()}
})
document.addEventListener('paste',e=>{if(tab===1&&!$('#modal').open&&e.clipboardData.files[0]?.type.startsWith('image/'))scan(e.clipboardData.files[0])})
let drag
document.addEventListener('pointerdown',e=>{
 const b=e.target.closest('button.cell');if(!b||e.button!==0||e.pointerType==='touch')return
 const p=+b.dataset.do.split(':')[1];if(pos.includes(p))drag=p
})
document.addEventListener('pointerup',e=>{
 if(drag==null)return
 const b=e.target.closest('button.cell'),p=drag;drag=null
 if(b){let q=+b.dataset.do.split(':')[1];if(p!==q)move(p,q)}
})
document.addEventListener('pointercancel',()=>drag=null)
$('#modal').addEventListener('click',e=>{if(e.target===$('#modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}})
