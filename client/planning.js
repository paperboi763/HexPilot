'use strict'
function matchup(a,b){
 const ids=x=>x.units.flatMap(u=>u.items.map(i=>i.id)).join(' ')
 const own=ids(a),other=ids(b)
 const core=a.units[0],rival=b.units[0]
 const overlap=a.units.filter(u=>b.units.some(v=>v.id===u.id))
 const risks=[]
 const warn=(weight,tag,why,adjust)=>risks.push({weight,tag,why,adjust})
 if(/Bloodthirster|HandOfJustice|Gunblade|SpiritVisage/i.test(own)&&/Morellonomicon|Sunfire|RedBuff/i.test(other))
  warn(3,'Heilungsreduktion','Die gegnerische Vorlage kann die Heilung deiner Einheiten verringern.','Plane Schilde oder zusätzliche Resistenzen für die Front ein.')
 if(/Gargoyle|TitansResolve|Bramble|ProtectorsVow/i.test(own)&&/LastWhisper|Evenshroud/i.test(other))
  warn(3,'Rüstungsreduktion','Die gegnerischen Items können den Schutz deiner Rüstungsitems abschwächen.','Ergänze die Front mit Leben oder einem Schild.')
 if(/SpiritVisage|Gargoyle|Dragon[s]?Claw/i.test(own)&&/VoidStaff|IonicSpark/i.test(other))
  warn(3,'Magieresistenz sinkt','Die gegnerische Vorlage kann Magieresistenz verringern.','Kombiniere Magieresistenz mit zusätzlichem Leben für den Haupttank.')
 if(core.items.some(i=>/Guinsoos/i.test(i.id))&&rival.p<14&&rival.items.length>=2)
  warn(2,'Früher Druck',core.name+' braucht Zeit zum Aufbauen. '+rival.name+' startet mit mehreren Items in den vorderen Reihen.','Halte einen zweiten Blocker vor deinem Carry bereit.')
 if(overlap.length>=3||overlap.some(u=>u.id===core.id))
  warn(overlap.some(u=>u.id===core.id)?3:1,'Gemeinsame Picks','Beide Vorlagen brauchen '+overlap.map(u=>u.name).join(', ')+'.','Bereite eine Alternative mit weniger gemeinsamen Einheiten vor.')
 return {risks,score:risks.reduce((total,x)=>total+x.weight,0),overlap}
}
function opponents(a){
 return comps().map((b,i)=>({i,b,...matchup(a,b)})).filter(v=>v.b.source!==a.source)
 .sort((a,b)=>b.score-a.score||a.i-b.i)
}
function threats(a){
 return opponents(a).filter(v=>v.score>0).slice(0,3)
}
function pivots(a,b){
 const score=matchup(a,b).score
 const gear=new Set(a.units.flatMap(u=>u.items.map(j=>j.id)))
 return comps().filter(x=>x.source!==a.source&&x.source!==b.source).map(x=>{
  const risk=matchup(x,b)
  const keep=[...new Set(x.units.flatMap(u=>u.items.filter(j=>gear.has(j.id)).map(j=>j.name)))]
  return {x,keep,risk,i:comps().indexOf(x)}
 }).filter(v=>v.risk.score<score)
 .sort((l,r)=>r.keep.length-l.keep.length||l.risk.score-r.risk.score).slice(0,2)
}
function riskStrip(x){
 const r=threats(x)[0]
 if(!r)return ''
 return button('risk:'+r.i,ic('shield',17)+'<span>Vor dem Spiel · '+esc(r.b.name)+'<small>'+esc(r.risks[0].tag)+'</small></span><b>Konter prüfen ›</b>','risk-strip')
}
function riskPanel(a,n){
 const b=comps()[n]
 const list=threats(a)
 const {risks}=matchup(a,b)
 const alternatives=pivots(a,b)
 return `<section class="riskBox panel">${title('shield','Mögliche Konter')}
 <div class="riskChoices">${list.map(v=>button('risk:'+v.i,img(v.b.units[0].id,'','avatar')+esc(v.b.name),n===v.i?'primary':'secondary')).join('')}</div>
 <div class="riskGrid"><div><h3>${esc(b.name)}</h3>
 ${risks.map(r=>`<p><b>${esc(r.tag)}</b> · ${esc(r.why)} ${esc(r.adjust)}</p>`).join('')||'<p>Aus den Vorlagen ergibt sich kein klarer Nachteil.</p>'}</div>
 <div><h3>Alternativen</h3>${alternatives.map(v=>button('alternative:'+v.i,img(v.x.units[0].id,'','avatar')+'<span>'+esc(v.x.name)+'<small>'+esc(v.keep.length?'Übernehmbar · '+v.keep.slice(0,2).join(', '):'Anderer Item-Bedarf')+'</small></span>›','pivot')).join('')||'<p>Keine Vorlage mit weniger erkannten Risiken.</p>'}</div></div>
 <small>Vergleich der geplanten Items und Einheiten. Keine Siegraten oder erkannten Lobby-Gegner.</small></section>`
}
if(typeof module!=='undefined')module.exports={matchup}
