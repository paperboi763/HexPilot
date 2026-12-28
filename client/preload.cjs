const {contextBridge,ipcRenderer}=require('electron')
const invoke=name=>(...args)=>ipcRenderer.invoke(name,...args)
const listen=name=>fn=>ipcRenderer.on(name,(_,payload)=>fn(payload))
contextBridge.exposeInMainWorld('client',{
 versions:invoke('versions'),upgrade:invoke('upgrade'),opacity:invoke('opacity'),
 notice:invoke('notice'),gameFrame:invoke('gameFrame'),initial:invoke('state'),refresh:invoke('refresh'),login:invoke('login'),show:invoke('show'),
 attach:invoke('attach'),typing:invoke('typing'),windows:invoke('windows'),photo:invoke('photo'),focus:invoke('overlayFocus'),
 onState:listen('state'),toggle:listen('toggle'),closed:listen('overlayClosed')
})
