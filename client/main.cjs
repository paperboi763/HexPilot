'use strict'
const {app, BrowserWindow, Notification, Menu, Tray, nativeImage, ipcMain, shell, powerMonitor, desktopCapturer, session,dialog}=require('electron')
const path=require('node:path')
const {Link}=require('./link.cjs')
if(process.env.HTTPS_PROXY||process.env.https_proxy)require('node:http').setGlobalProxyFromEnv?.()
const tls=require('node:tls')
if(tls.setDefaultCACertificates)tls.setDefaultCACertificates([...tls.getCACertificates('default'),...tls.getCACertificates('system')])
const {target}=require('./game.cjs')
const mac=process.platform==='darwin'
app.setName('HexPilot')
if(process.platform==='win32')app.setAppUserModelId('de.hexpilot.desktop')
let win,overlay,tray,sync,quitting=false,refreshTimer,loaded=false
const loginOptions=()=>mac?{}:{path:process.execPath,args:['--background']}
function login(){return app.isPackaged&&['darwin','win32'].includes(process.platform)&&app.getLoginItemSettings(loginOptions()).openAtLogin}
function focus(){
 if(!win||win.isDestroyed())return
 if(win.isMinimized())win.restore()
 win.show();win.focus()
}
function toggleOverlay(){
 if(overlay&&!overlay.isDestroyed()){if(overlay.isVisible())overlay.hide();else overlay.show();return}
 if(loaded)win.webContents.send('toggle')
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
   return {action:'allow',overrideBrowserWindowOptions:{width:440,height:710,minWidth:355,minHeight:400,title:'HexPilot · Overlay',backgroundColor:'#0b0e15',alwaysOnTop:true,autoHideMenuBar:true,skipTaskbar:true,resizable:true,fullscreenable:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}}}
  }
  openLink(url);return {action:'deny'}
 })
 win.webContents.on('did-create-window',w=>{
  overlay=w;restrict(w);w.setMenuBarVisibility(false)
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  w.setAlwaysOnTop(true,'floating')
  if(mac)w.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true})
  w.on('closed',()=>{overlay=null;if(loaded&&!win.isDestroyed())win.webContents.send('overlayClosed')})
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
 handle('overlayFocus',()=>overlay?.show())
 let notified=-Infinity
 handle('notice',async message=>{
  if(!Notification.isSupported()||win.isFocused()||typeof message!=='string'||!message||performance.now()-notified<30000)return
  notified=performance.now()
  new Notification({title:'HexPilot · Mögliche Augments',body:message.slice(0,170),silent:true,icon}).show()
 })
 let locked=false,capturing=false,lastFrame=-Infinity
 powerMonitor.on('lock-screen',()=>{locked=true})
 powerMonitor.on('unlock-screen',()=>{locked=false})
 handle('gameFrame',async()=>{
  if(locked||capturing||performance.now()-lastFrame<4000)return {state:'paused'}
  lastFrame=performance.now()
  capturing=true
  try{
   if(mac&&require('electron').systemPreferences.getMediaAccessStatus('screen')==='denied')return {state:'denied'}
   const list=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0}})
   const game=target(list)
   if(!game)return {state:'waiting'}
   const frames=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:1920,height:1200}})
   const view=target(frames)
   if(locked||!view||view.id!==game.id||view.thumbnail.isEmpty())return {state:'hidden'}
   return {state:'ok',image:view.thumbnail.toPNG()}
  }catch{return {state:'denied'}}
  finally{capturing=false}
 })
 handle('windows',async()=>{
  const windows=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0}})
  return windows.filter(x=>x.name&&!x.name.startsWith('HexPilot')).map(x=>({id:x.id,name:x.name})).slice(0,100)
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
