'use strict'
// Only the game, never the launcher, browser tabs or entire desktop.
function isGame(name){
 return /^(?:Teamfight Tactics(?: \(TM\) Client)?|League of Legends (?:\(TM\)|™) Client|League of Legends™|League of Legends \(TM\) Client - Teamfight Tactics)$/i.test(String(name).trim())
}
function target(list){
 const games=list.filter(w=>isGame(w.name)&&/^window:\d+:/.test(w.id))
 return games.length===1?games[0]:null
}
module.exports={target,isGame}
