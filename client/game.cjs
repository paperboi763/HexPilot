'use strict'
// Automatic discovery stays strict. An explicit selection never falls back to another window.
function isGame(name){
 return /^(?:Teamfight Tactics(?: \(TM\) Client)?|League of Legends (?:\(TM\)|™) Client|League of Legends™|League of Legends \(TM\) Client - Teamfight Tactics)$/i.test(String(name).trim())
}
function target(list,pinned){
 if(pinned){
  if(pinned.lost||!/^window:\d+:/.test(pinned.id))return null
  return list.find(w=>w.id===pinned.id&&w.name===pinned.name)||null
 }
 const games=list.filter(w=>isGame(w.name)&&/^window:\d+:/.test(w.id))
 return games.length===1?games[0]:null
}
function choices(list,skip=[]){
 return list.filter(w=>w.name&&/^window:\d+:/.test(w.id)&&!skip.includes(w.id)&&!/^HexPilot\b/.test(w.name))
 .map(({name,id})=>({id,name,game:isGame(name),likely:/teamfight tactics|league of legends|\bTFT\b/i.test(name)}))
 .sort((a,b)=>Number(b.game)-Number(a.game)||Number(b.likely)-Number(a.likely)).slice(0,100)
}
module.exports={target,isGame,choices}
