'use strict'
// All suggestions are derived from templates. Camera output is never a parameter.
const Coach=(()=>{
 const uniq=a=>[...new Set(a)]
 const counts=a=>a.reduce((m,id)=>m.set(id,(m.get(id)||0)+1),new Map())
 const allGear=x=>x.units.flatMap(u=>u.items.map(i=>i.id))
 function road(x){
  const level=Number(x.style.slice(-1)),slow=x.style.startsWith('Reroll'),carry=x.units[0].name
  const tank=x.units.find(u=>u.p<14&&u.items.length>1)?.name
  const goals=x.units.filter(u=>u.stars>=3).map(u=>u.name).join(', ')||carry
  const first=x.units.filter(u=>u.cost<=2).slice(0,3).map(u=>u.name).join(', ')
  let rows=[
   ['2-1',slow&&level===5?3:4,10,slow&&level===5?'XP sparen':'Frühes Board',first?'Frühe Bausteine der Vorlage · '+first:'Günstige Front und einen vorläufigen Item-Träger einplanen.'],
   ['2-5',slow&&level===5?4:5,20,'Zinsen aufbauen',slow?'Paare der Ziel-Champions sammeln.':'Front und Schaden auf zwei Sterne bringen.'],
   ['3-2',slow&&level===5?5:6,30,slow&&level===5?'Auf Level 5 bleiben':'Board festigen',tank?'Ein defensives Item für '+tank+' vorbereiten.':'Günstigen Tank als Übergang einplanen.']]
  if(slow){
   rows.push(['3-5',level,50,'Reroll-Fenster','Auf Level '+level+' primär Gold über 50 für '+goals+' einsetzen.'],
   ['4-2',level,30,'Drei Sterne prüfen','Aufwertungen vor dem Leveln abschließen. Für einen letzten Rollversuch ein Limit setzen.'],
   ['5-1',Math.min(9,level+2),20,'Team ergänzen','Nach den Kern-Upgrades in Level und fehlende Synergien investieren.'])
  }else{
   rows.push(['3-5',7,50,'Übergang vorbereiten','Einen Platz für '+carry+' und die zugehörigen Items reservieren.'],
   ['4-2',8,level===9?50:30,level===9?'Gold für Level 9 sichern':'Hauptteam aufbauen',level===9?'Auf Level 8 nur zur Stabilisierung rollen.':'Nach dem Levelkauf Budget für '+carry+' und die Front einplanen.'],
   ['5-1',level===9?9:8,level===9?30:20,level===9?'Level 9 erreichen':'Kern vollenden','Die teuren Einheiten ergänzen und '+carry+' aufwerten.'])
  }
  return rows
 }
 function shared(a,b){
  const pool=counts(allGear(b))
  const kept=allGear(a).filter(id=>{const left=pool.get(id)||0;if(left<1)return false;pool.set(id,left-1);return true})
  const same=a.units.filter(u=>b.units.some(v=>u.id===v.id))
  const rate=allGear(a).length?kept.length/allGear(a).length:0
  return {kept,same,rate,score:rate*.65+same.length/a.units.length*.35}
 }
 function pivotsFor(x,all){
  return all.map((b,i)=>({i,b,...shared(x,b)})).filter(p=>p.b.source!==x.source)
   .sort((a,b)=>b.score-a.score||a.i-b.i)
 }
 function components(x,items){
  const map=new Map()
  x.units.forEach((u,j)=>u.items.forEach((it,i)=>{
   for(const id of items[it.id]?.parts||[]){
    let v=map.get(id)||{id,n:0,weight:0,uses:[]}
    v.n++;v.weight+=j===0?5-i*.1:u.items.length>=2?2:1
    if(!v.uses.some(k=>k.item===it.id&&k.u===u.id))v.uses.push({item:it.id,u:u.id,name:u.name})
    map.set(id,v)
   }
  }))
  return [...map.values()].sort((a,b)=>b.weight-a.weight)
 }
 function itemRole(id){
  if(/Gargoyle|Warmog|Steadfast|SpiritVisage|Bramble|Sunfire|Crown[gG]uard|ProtectorsVow|DragonsClaw|Evenshroud|IonicSpark/.test(id))return 'tank'
  if(/SpearOfShojin|BlueBuff|AdaptiveHelm/.test(id))return 'mana'
  if(/HandOfJustice|Bloodthirster|HextechGunblade/.test(id))return 'heal'
  if(/Steraks|EdgeOfNight|Titan|Quicksilver/.test(id))return 'fighter'
  if(/Rabadon|Jeweled|Archangel|VoidStaff|Morello|Nashor|StrikersFlail/.test(id))return 'magic'
  if(/Guinsoo|Kraken|RedBuff/.test(id))return 'speed'
  return 'attack'
 }
 function substitutes(id,unit,items){
  const slot=itemRole(id),parts=items[id]?.parts||[]
  if(!parts.length||/Emblem|Tacticians|ThiefsGloves/.test(id))return []
  const second=({magic:'mana',mana:'magic',attack:'speed',speed:'attack',heal:'fighter',fighter:'heal',tank:'fighter'})[slot]
  return Object.keys(items).filter(k=>items[k].parts.length===2&&!/Emblem|Tacticians|ThiefsGloves/.test(k)&&!unit.items.some(j=>j.id===k))
   .map(k=>({id:k,score:(itemRole(k)===slot?8:itemRole(k)===second?3:0)+items[k].parts.some(p=>parts.includes(p))}))
   .filter(r=>r.score>=3).sort((a,b)=>b.score-a.score).slice(0,2).map(a=>a.id)
 }
 function shop(x,all,db){
  const roster=x.units.map((u,i)=>({...u,group:!i||u.stars>=3||u.items.length>=2?'Kern':u.cost>=5?'Luxus':'Ergänzung',stars:Math.max(u.stars,u.cost>=5&&!u.items.length?1:2)}))
  const extra=[],pool=uniq(all.flatMap(b=>b.units.map(u=>u.id))).map(id=>({id,...db[id]})).filter(u=>u.name&&!roster.some(r=>r.id===u.id))
  const carry=roster[0],front=roster.find(u=>u.p<14&&u!==carry&&u.items.length)||roster.find(u=>u!==carry&&u.p<14)
  for(const [group,targets]of [['Übergang',[carry,front]],['Alternative',[carry,front]]]){
   for(const target of targets.filter(Boolean)){
    const info=db[target.id]
    if(!info)continue
    const tank=/Tank/.test(info.role)
    const ranked=pool.filter(u=>!extra.some(z=>z.id===u.id)&&(group==='Übergang'?u.cost<=2&&u.cost<target.cost:u.cost>=Math.max(1,target.cost-1)&&u.cost<=target.cost+1))
     .map(u=>({u,score:(u.role===info.role?8:0)+(u.role.slice(0,2)===info.role.slice(0,2)?3:0)+u.traits.filter(t=>info.traits.includes(t)).length*2}))
     .filter(v=>/Tank/.test(v.u.role)===tank&&(tank||v.score>=3))
     .sort((a,b)=>b.score-a.score||a.u.cost-b.u.cost)
    if(ranked.length)extra.push({...ranked[0].u,stars:2,group,target:target.name})
   }
  }
  const order=['Kern','Ergänzung','Übergang','Alternative','Luxus']
  return [...roster,...extra].sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group))
 }
 function rank(a,x,db,items={}){
  const rr=x.style.startsWith('Reroll'),name=a.en,desc=a.info||'',traits=x.units.flatMap(u=>db[u.id]?.traits||[])
  const en=a.name.toLowerCase(),norm=s=>s.toLowerCase().replace(/[^a-zäöüß]/g,'')
  const core=x.units[0],traitsCore=db[core.id]?.traits||[]
  const theme=/circlet|crown|prismatic tour/i.test(name)&&/Reif|Krone|Prismatische|Tour/i.test(a.name)
  const special={'Olaf':'Axe Crescendo','Renekton':'Lifeguard on Duty','Sett':'Punch Line','Kayn':'Early Learnings',"Kai'Sa":'100% Chance of Slay'}
  if(special[core.name]===name)return ['S+','Spezialisierte Variante für '+core.name]
  if(theme){
   const t=uniq(traits).filter(t=>norm(t).length>=3&&norm(en).includes(norm(t))).sort((a,b)=>b.length-a.length)[0]
   if(t){
    const n=traits.filter(v=>v===t).length
    return [n>=3&&traitsCore.includes(t)?'S+':n>=2?'S':'B',t+' · '+n+' Einheiten in der Vorlage']
   }
   if(traits.length)return ['C','Kein passendes Merkmal im Namen erkannt']
  }
  const high=x.units.filter(u=>u.cost===5)
  if(name==='Aim High')return high.length?[x.style==='Fast 9'?'S':'A','Bonus für 5-Gold-Käufe wie '+high[0].name+' · Freischaltungen beachten']:['C','Die Vorlage enthält keinen 5-Gold-Champion']
  if(name==='Cloning')return rr?['S','Zufallskopien helfen bei den Drei-Sterne-Zielen']:['B','Zufallskopien statt Gold für den Levelaufstieg']
  if(name==='Booster Box'||/^Booster Pack/.test(name))return ['B','Zufällige Champions · kein garantierter Treffer für '+core.name]
  if(/^Heroic Grab Bag|^Team Building/.test(name))return rr&&core.cost<=3?['S','Die kleinen Duplikatoren passen zu '+core.name]:['B','Kleine Duplikatoren sind auf Einheiten bis 3 Gold begrenzt']
  if(name==='Late Game Specialist')return x.style==='Fast 9'?['S','Die Auszahlung passt zum Ziel auf Level 9']:['C','Der Goldbonus setzt Level 9 voraus']
  if(name==='Shopping Spree')return rr?['B','Rolls sind an Levelaufstiege gebunden']:['S','Zusätzliche Shops bei jedem Levelaufstieg']
  if(name==='Silver Spoon')return rr?['B','Frühe Erfahrung verschiebt das Rollfenster']:['A','10 ERF unterstützen den Levelplan']
  if(/^Advanced Loan/.test(name))return ['B','Frühes Gold kostet einen Rang der nächsten Augmentierung']
  if(name==='Bodyguard Training')return [rr?'A':'S','Rüstung und Magieresistenz skalieren mit dem Level']
  if(name==='Hard Bargain')return ['B','Zusätzliches Gold gegen freie Wahl im Karussell']
  if(/^Blind Box/.test(name))return ['B','Zufälliger Effekt und Goldverlust sind schwer planbar']
  if(/^Champ Delivery/.test(name)){
   const price=Number(desc.match(/(\d)-Gold-Champion/)?.[1])
   const goals=x.units.filter(u=>u.cost===price)
   if(price)return [price===core.cost&&rr?'S':goals.length?'A':'C',goals.length?'Passende Kostenstufe für '+goals.map(u=>u.name).join(', '):'Keine Einheit dieser Kostenstufe in der Vorlage']
  }
  if(/^(Backup Bows|Marksman Apprentice|Tank Apprentice|Beltsmith|Staffsmith|Swordsmith|Replication)/.test(name)){
   const best=components(x,items).find(v=>name==='Replication'?v.n>=3:desc.includes(items[v.id].name))
   if(best)return [best.n>=3?'S':'A',items[best.id].name+' · '+best.n+'× im Itemplan']
   if(name==='Replication')return ['B','Die Vorlage verteilt den Bedarf auf verschiedene Komponenten']
  }
  if(/^(Small Grab Bag|Big Grab Bag|Woven Magic|Salvage Bin|Buried Treasures|Radiant Relics|Living Forge|Latent Forge)/.test(name))return ['A','Zusätzliche Item-Optionen für das Endboard']
  if(/^(Invested|All That Shimmers|Investment Strategy|Hustler|Money Monsoon)/.test(name))return ['A','Wirtschaftsbonus für '+(rr?'zusätzliche Rolls':'Level und spätere Shops')]
  if(/Trade Sector|Prismatic Ticket|Rolling For Days|Commerce Core|Pandora.s Bench|Worth the Wait|Weight The Worth/i.test(name))
    return rr?['S','Passt zur Suche nach drei Sternen']:['B','Die Vorlage priorisiert Level statt vieler Rolls']
  if(/Level Up!|Hedge Fund|Patient Study|Birthday Present|Knowledge Download|Going Long|Bronze For Life.*XP/i.test(name))
    return rr?['B','Levelbonus kann das Rollfenster verkürzen']:['S','Unterstützt den frühen Levelaufstieg']
  if(/Jeweled Lotus/i.test(name)&&core.items.some(it=>/InfinityEdge|JeweledGauntlet/.test(it.id)))return ['B','Kritische Treffer sind bereits im Itemplan berücksichtigt']
  if(/Portable Forge|Item Grab Bag|Jeweled Lotus|Pandora.s Items|Component Buffet|Ascension/i.test(name))return ['A','Flexibler Item- oder Kampfbonus']
  if(/3 Stern|3-Stern|Aktualisier|Shop.*kostenlos/i.test(desc)&&rr)return ['A','Unterstützt Rerolls oder Aufwertungen']
  if(/Erfahrungspunkte|\bEP\b/i.test(desc)&&!rr)return ['A','Erfahrung passt zum Levelplan']
  if(/Angriffstempo/i.test(desc)&&core.items.some(i=>itemRole(i.id)==='speed'))return ['A','Angriffstempo passt zu '+core.name]
  if(/Du erhältst \d+ Gold[.,]/i.test(desc))return ['B','Goldbonus · weitere Bedingungen beachten']
  if(/zufällig/i.test(desc))return ['B','Zufallseffekt · Nutzen für die Vorlage schwankt']
  return ['B','Situativ · für den Effekt aufklappen']
 }
 const formations=[
  ['Standard','Ausgangspositionen der Teamvorlage.'],
  ['Flächenschaden','Verteile die hinteren Reihen auf beide Seiten und lasse Lücken.'],
  ['Starke Nahkämpfer','Stelle die Front zentral zusammen und halte den Carry dahinter.'],
  ['Zugriff auf die Backline','Schirme den Carry in der Ecke mit einem Begleitschutz ab.'],
  ['Starke Tanks','Bündle den Schaden auf einer Seite der gegnerischen Front.'],
  ['Gespiegelt','Tausche linke und rechte Brettseite.']
 ]
 function arrange(units,mode){
  const base=units.map(u=>u.p)
  if(mode===0)return base
  if(mode===5)return base.map(p=>p+6-2*(p%7))
  const maps=[
   null,
   [[0,6,3,1,5,8,12,10],[21,27,17,24,14,20,23,25]],
   [[3,2,4,1,5,10,9,11],[24,22,26,17,16,18,21,27]],
   [[1,2,3,4,5,0,6,8],[21,22,14,15,24,16,26,18]],
   [[1,0,2,3,8,9,4,5],[22,21,23,15,14,16,24,17]]
  ]
  const [front,back]=maps[mode]
  const order=units.map((u,i)=>({u,i,front:u.p<14})).sort((a,b)=>Number(b.i===0)-Number(a.i===0)||b.u.items.length-a.u.items.length)
  const out=[],taken=new Set()
  for(const entry of order){
   const line=entry.front?front:back
   const pool=entry.front?[...Array(14).keys()]:[...Array(14).keys()].map(n=>n+14)
   const spot=[...line,...pool,...base].find(k=>!taken.has(k))
   taken.add(spot);out[entry.i]=spot
  }
  return out
 }
 function odds({chance,left,total,gold,xp,rounds,income,reserve}){
  const slot=(chance/100)*Math.min(1,left/Math.max(1,total))
  const single=1-(1-slot)**5
  const result=r=>({rolls:r,p:1-(1-single)**r})
  const balance=[gold],interest=[]
  let cash=gold,slowRolls=0
  for(let i=0;i<rounds;i++){
   const gain=Math.min(5,Math.floor(cash/10))
   interest.push(gain);cash+=income+gain;balance.push(cash)
   const count=Math.max(0,Math.floor((cash-reserve)/2))
   slowRolls+=count;cash-=count*2
  }
  return {single,expected:single?2/single:Infinity,fast:result(Math.floor(gold/2)),slow:result(slowRolls),balance,interest,cash,xpCost:Math.ceil(xp/4)*4,passive:Math.ceil(xp/2)}
 }
 return {road,shared,pivotsFor,components,itemRole,substitutes,shop,rank,formations,arrange,odds}
})()
if(typeof module!=='undefined')module.exports=Coach
