'use strict'
const {app, BrowserWindow, Notification, Menu, Tray, nativeImage, ipcMain, shell, powerMonitor, desktopCapturer, session,dialog}=require('electron')
const path=require('node:path')
const {Link}=require('./link.cjs')
if(process.env.HTTPS_PROXY||process.env.https_proxy)require('node:http').setGlobalProxyFromEnv?.()
const tls=require('node:tls')
if(tls.setDefaultCACertificates)tls.setDefaultCACertificates([...tls.getCACertificates('default'),...tls.getCACertificates('system')])
const {target,choices}=require('./game.cjs')
const mac=process.platform==='darwin'
app.setName('HexPilot')
if(process.platform==='win32')app.setAppUserModelId('de.hexpilot.desktop')
let attached=null,win,overlay,tray,sync,quitting=false,refreshTimer,loaded=false
const loginOptions=()=>mac?{}:{path:process.execPath,args:['--background']}
function login(){return app.isPackaged&&['darwin','win32'].includes(process.platform)&&app.getLoginItemSettings(loginOptions()).openAtLogin}
function focus(){
 if(!win||win.isDestroyed())return
 if(win.isMinimized())win.restore()
 win.show();win.focus()
}
function raiseOverlay(){
 if(!overlay||overlay.isDestroyed())return
 overlay.setAlwaysOnTop(true,'screen-saver')
 overlay.showInactive()
 overlay.moveTop()
}
function toggleOverlay(){
 if(overlay&&!overlay.isDestroyed()){if(overlay.isVisible())overlay.hide();else raiseOverlay();return}
 if(loaded){focus();win.webContents.send('toggle')}
}
function trayMenu(){
 let st=sync.state()
 const list=[
 {label:'HexPilot öffnen',click:focus},
 {label:'Overlay ein-/ausblenden',click:toggleOverlay},
 {type:'separator'},
 {label:st.busy?'Meta wird geprüft …':st.error?'Letzter Abruf fehlgeschlagen':st.last?'Aktualisiert · '+new Date(st.last).toLocaleString('de-DE'):'Noch keine Daten',enabled:false},
 {label:'Jetzt aktualisieren',click:()=>sync.tick(true),enabled:!!sync.url&&!st.busy},
 {label:'Beim Anmelden starten',type:'checkbox',checked:login(),enabled:app.isPackaged&&['win32','darwin'].includes(process.platform),click:item=>setLogin(item.checked)},
 {type:'separator'},{label:'HexPilot beenden',click:()=>app.quit()}]
 tray.setContextMenu(Menu.buildFromTemplate(list))
}
function setLogin(v){
 try{app.setLoginItemSettings({openAtLogin:!!v,...loginOptions()})}catch{}
 notify(false)
 return login()
}
function snapshot(withData){return {...sync.state(),login:login(),data:withData?sync.data:undefined}}
function notify(changed){
 if(loaded&&!win.isDestroyed())win.webContents.send('state',snapshot(changed))
 trayMenu()
 clearTimeout(refreshTimer)
 if(sync.url&&!sync.busy)refreshTimer=setTimeout(()=>sync.tick(),Math.max(500,sync.next-Date.now()+100))
}
function handle(key,fn){
 ipcMain.handle(key,(e,...args)=>{
  if(e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('Fenster unbekannt')
  return fn(...args)
 })
}
function restrict(w){
 w.webContents.on('will-navigate',e=>e.preventDefault())
 w.webContents.on('will-attach-webview',e=>e.preventDefault())
}
function openLink(url){
 try{
 const u=new URL(url)
 if(u.protocol==='https:'&&['www.metatft.com','docs.google.com','developer.riotgames.com','raw.communitydragon.org','tftactics.gg','tftacademy.com'].includes(u.hostname))shell.openExternal(u.href).catch(()=>{})
 }catch{}
}
async function start(){
 sync=new Link(path.join(app.getPath('userData'),'meta'),notify)
 await sync.init()
 const icon=path.join(__dirname,'icon.png')
 win=new BrowserWindow({title:'HexPilot',width:1390,height:920,minWidth:930,minHeight:625,show:false,backgroundColor:'#0b0e15',icon,autoHideMenuBar:true,webPreferences:{backgroundThrottling:false,preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
 restrict(win)
 session.defaultSession.setPermissionRequestHandler((_,__,cb)=>cb(false))
 session.defaultSession.setPermissionCheckHandler(()=>false)
 win.webContents.setWindowOpenHandler(({url,frameName})=>{
  if(url==='about:blank'&&frameName==='hexpilot-mini'&&!overlay){
   return {action:'allow',overrideBrowserWindowOptions:{width:450,height:750,minWidth:355,minHeight:430,show:false,frame:false,focusable:false,minimizable:false,maximizable:false,...(mac?{type:"panel"}:{}),title:'HexPilot · Overlay',backgroundColor:'#0b0e15',alwaysOnTop:true,autoHideMenuBar:true,skipTaskbar:true,resizable:true,fullscreenable:false,webPreferences:{backgroundThrottling:false,contextIsolation:true,nodeIntegration:false,sandbox:true}}}
  }
  openLink(url);return {action:'deny'}
 })
 win.webContents.on('did-create-window',w=>{
  overlay=w;restrict(w);w.setMenuBarVisibility(false)
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  const area=require('electron').screen.getDisplayMatching(win.getBounds()).workArea
  const width=Math.min(450,area.width-22),height=Math.min(750,area.height-24)
  w.setBounds({width,height,x:area.x+area.width-width-12,y:area.y+12})
  w.setFocusable(false);w.setAlwaysOnTop(true,'screen-saver')
  if(mac)w.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true})
  w.once('ready-to-show',()=>{if(overlay===w&&!w.isVisible())raiseOverlay()})
  w.on('closed',()=>{overlay=null;attached=null;if(loaded&&!win.isDestroyed())win.webContents.send('overlayClosed')})
 })
 win.on('close',e=>{if(!quitting&&tray){e.preventDefault();win.hide()}})
 win.webContents.on('did-finish-load',()=>{loaded=true})
 tray=new Tray(nativeImage.createFromPath(path.join(__dirname,mac?'trayTemplate.png':'icon.png')).resize({width:mac?18:24,height:mac?18:24}))
 tray.setToolTip('HexPilot · TFT Companion')
 if(!mac)tray.on('click',focus)
 trayMenu()
 const menu=[{label:'HexPilot',submenu:[{label:'Hauptfenster',click:focus},{label:'Overlay',accelerator:'CmdOrCtrl+Shift+O',click:toggleOverlay},{label:'Jetzt aktualisieren',click:()=>sync.tick(true)},{type:'separator'},{label:'Beenden',accelerator:'CmdOrCtrl+Q',click:()=>app.quit()}]},{label:'Bearbeiten',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]}]
 Menu.setApplicationMenu(Menu.buildFromTemplate(menu))
 const updates=require('./updates.cjs')
 let release=null,pending,checkedAt=0
 handle('opacity',v=>{if(Number.isFinite(v)&&overlay&&!overlay.isDestroyed())overlay.setOpacity(Math.max(.55,Math.min(1,v)))})
 handle('versions',async()=>{
  if(pending)return pending
  if(release&&Date.now()-checkedAt<60000)return release
  pending=updates.latest().then(v=>{checkedAt=Date.now();return release=v}).finally(()=>{pending=null})
  return pending
 })
 handle('upgrade',async()=>{
  if(!release?.url)return false
  try{await shell.openExternal(release.url);return true}catch{return false}
 })
 handle('state',()=>snapshot(true))
 handle('refresh',async()=>{await sync.tick(true);return snapshot(false)})
 handle('login',on=>setLogin(on===true))
 handle('show',focus)
 handle('overlayFocus',raiseOverlay)
 handle('typing',on=>{
  if(!overlay||overlay.isDestroyed())return
  overlay.setFocusable(on===true)
  if(on===true)overlay.focus()
  else raiseOverlay()
 })
 let notified=-Infinity
 handle('notice',async message=>{
  if(!Notification.isSupported()||win.isFocused()||typeof message!=='string'||!message||performance.now()-notified<30000)return
  notified=performance.now()
  new Notification({title:'HexPilot · Mögliche Augments',body:message.slice(0,170),silent:true,icon}).show()
 })
 let locked=false,capturing=false,lastFrame=-Infinity
 powerMonitor.on('lock-screen',()=>{locked=true})
 powerMonitor.on('unlock-screen',()=>{locked=false})
 const sources=(width=0,height=0)=>desktopCapturer.getSources({types:['window'],thumbnailSize:{width,height}})
 const denied=()=>mac&&require('electron').systemPreferences.getMediaAccessStatus('screen')==='denied'
 async function windows(){
  if(locked||denied())throw Error('Keine Aufnahmeberechtigung')
  const list=await sources()
  return choices(list,BrowserWindow.getAllWindows().map(w=>w.getMediaSourceId()))
 }
 handle('windows',windows)
 handle('attach',async(id,name)=>{
  if(id===null){attached=null;return true}
  if(typeof id!=='string'||typeof name!=='string')return false
  const w=target(await windows(),{id,name})
  if(!w)return false
  attached={id:w.id,name:w.name};lastFrame=-Infinity
  return true
 })
 handle('gameFrame',async(manual,pinnedId)=>{
  const pin=attached
  if((pin?.id||null)!==(pinnedId||null)||pin?.lost)return {state:'lost'}
  if(locked||capturing)return {state:'paused'}
  if(performance.now()-lastFrame<(manual===true?350:3500))return {state:'cooldown'}
  lastFrame=performance.now()
  capturing=true
  try{
   if(denied())return {state:'denied'}
   const list=await sources()
   const game=target(list,pin)
   if(!game){
    if(pin){pin.lost=true;return {state:'lost'}}
    return {state:'waiting'}
   }
   if(locked||pin!==attached)return {state:'paused'}
   const frames=await sources(1920,1200)
   const view=target(frames,pin)
   if(locked||pin!==attached||!view||view.id!==game.id||view.thumbnail.isEmpty())return {state:'hidden'}
   const size=view.thumbnail.getSize()
   if(size.width<240||size.height<135)return {state:'hidden'}
   const pix=view.thumbnail.resize({width:48,height:28}).toBitmap()
   if(!pix.some((v,i)=>i%4!==3&&v>24))return {state:'black'}
   if(pin&&overlay?.isVisible()){
    if(!overlay.isAlwaysOnTop())overlay.setAlwaysOnTop(true,'screen-saver')
    if(!overlay.isFocusable())overlay.moveTop()
   }
   return {state:'ok',image:view.thumbnail.toPNG()}
  }catch{return {state:denied()?'denied':'failed'}}
  finally{capturing=false}
 })
 handle('photo',async id=>{
  if(typeof id!=='string'||!id.startsWith('window:'))return null
  const windows=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:2300,height:1500}})
  let im=windows.find(x=>x.id===id)?.thumbnail
  return im&&!im.isEmpty()?im.toPNG():null
 })
 await win.loadFile(path.join(__dirname,'index.html'))
 if(!process.argv.includes('--background')&&!(mac&&app.getLoginItemSettings().wasOpenedAtLogin))focus()
 powerMonitor.on('resume',()=>sync.tick())
 setInterval(()=>sync.tick(),60000).unref()
 if(sync.next>Date.now())notify(false)
 else sync.tick()
}
if(!app.requestSingleInstanceLock())app.quit()
else{
 app.on('second-instance',focus)
 app.on('before-quit',()=>{quitting=true})
 app.on('activate',focus)
 app.whenReady().then(start).catch(err=>{dialog.showErrorBox('HexPilot',err.message);app.quit()})
}
