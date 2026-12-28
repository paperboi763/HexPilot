'use strict'
const version=require('./package.json').version
const project='paperboi763/HexPilot'
const base='https://github.com/'+project+'/releases'
function inspect(r,current=version,os=process.platform,arch=process.arch){
 const tag=r?.tag_name
 if(r?.draft||r?.prerelease||typeof tag!=='string'||!/^v?\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(tag))return {error:true}
 const v=tag.replace(/^v/,''),parts=current.split('.')
 const diff=v.split('.').map((p,i)=>Number(p)-Number(parts[i])).find(n=>n)
 if(!(diff>0))return {current:true}
 const suffix={'win32-x64':'Windows-x64.msi','darwin-arm64':'Mac-Apple-Silicon.zip','darwin-x64':'Mac-Intel.zip'}[os+'-'+arch]
 const name='HexPilot-'+v+'-'+suffix
 const url=base+'/download/'+tag+'/'+name
 const direct=!!suffix&&Array.isArray(r.assets)&&r.assets.some(a=>a.name===name&&a.browser_download_url===url)
 return {v,direct,url:direct?url:base+'/tag/'+tag,notes:String(r.body||'').slice(0,4000)}
}
async function latest(){
 try{
  const res=await fetch('https://api.github.com/repos/'+project+'/releases/latest',{headers:{'User-Agent':'HexPilot/'+version},signal:AbortSignal.timeout(10000),redirect:'error'})
  if(res.ok)return inspect(await res.json())
 }catch{}
 return {error:true}
}
module.exports={latest,inspect}

