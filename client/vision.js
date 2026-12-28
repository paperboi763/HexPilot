'use strict'
// Coarse luminance hashes select candidates. Recheck full RGB patches at
// multiple scales and reject weak, ambiguous or heavily overlapping hits.
function vision(){
 let groups=[]
 const pairs=[[0,2,1,7,3,6,4,10,5,0,6,14,7,13,8,2,9,15,12,10,11,1],
 [0,5,1,4,2,11,3,9,4,15,5,13,6,8,7,14,8,10,9,12,10,3],
 [0,9,1,6,2,5,3,4,4,13,5,7,6,15,7,2,8,14,9,11,10,12]]
 const coarse=new Float32Array(16),fine=new Float32Array(192)
 const context=(w,h)=>new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})
 function hash(f,p){
  let h=0
  for(let i=0;i<p.length;i+=2)h=h*2+Number(f[p[i]]>f[p[i+1]])
  return h
 }
 function processFrame(frame){
  const W=frame.width,H=frame.height
  const ctx=context(W,H);ctx.drawImage(frame,0,0);frame.close()
  const rgb=ctx.getImageData(0,0,W,H).data
  const pitch=W+1,lum=new Int32Array(pitch*(H+1))
  for(let y=0,p=0;y<H;y++){
   let sum=0
   for(let x=0,j=(y+1)*pitch+1;x<W;x++,p+=4,j++){
    sum+=(rgb[p]+2*rgb[p+1]+rgb[p+2])>>2
    lum[j]=lum[j-pitch]+sum
   }
  }
  function average(x,y,s){
   let off=y*pitch+x,b=off+s*pitch
   return lum[b+s]-lum[b]-lum[off+s]+lum[off]
  }
  function patch(x,y,s){
   for(let i=0,k=0;i<4;i++)for(let j=0;j<4;j++)coarse[k++]=average(x+j*s,y+i*s,s)
  }
  function normalize(a){
   let sum=0,sq=0
   for(let i=0;i<a.length;i++){sum+=a[i];sq+=a[i]*a[i]}
   let mean=sum/a.length,std=Math.sqrt(Math.max(0,sq/a.length-mean*mean))
   if(std<12)return false
   for(let i=0;i<a.length;i++)a[i]=(a[i]-mean)/std
   return true
  }
  function sample(x,y,size){
   let n=0
   for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const u=x+(j+.5)*size/8,v=y+(i+.5)*size/8,rad=size*.028
    const l=Math.floor(u-rad)*4,r=Math.floor(u+rad)*4,t=4*W*Math.floor(v-rad),b=4*W*Math.floor(v+rad)
    for(let k=0;k<3;k++)fine[n++]=(rgb[t+l+k]+rgb[t+r+k]+rgb[b+l+k]+rgb[b+r+k])/4
   }
   return normalize(fine)
  }
  function dot(a,b){
   let r=0
   for(let i=0;i<a.length;i++)r+=a[i]*b[i]
   return r/a.length
  }
  if(!groups.length){
   // The template sheet uses fixed 48-pixel cells.
   return (labels)=>{
    groups=pairs.map(()=>new Map())
    labels.forEach((v,k)=>{
     let x=(k%16)*48,y=(k>>4)*48
     patch(x,y,12)
     if(!normalize(coarse)||!sample(x,y,48))return
     let t={...v,rough:coarse.slice(),ref:fine.slice()}
     pairs.forEach((p,i)=>{
      const h=hash(t.rough,p),m=groups[i]
      if(!m.has(h))m.set(h,[])
      m.get(h).push(t)
     })
    })
   }
  }
  const candidates=[],out=[]
  for(const s of [4,5,6,7,8,9,10,12,14,16,19,22,25,29,33,38,44,50]){
   const sz=s*4,step=Math.max(2,Math.floor(s*.52))
   for(let y=0;y<=H-sz;y+=step)for(let x=0;x<=W-sz;x+=step){
    patch(x,y,s)
    let normalized=false
    for(let i=0;i<3;i++){
     const bucket=groups[i].get(hash(coarse,pairs[i]))
     if(!bucket)continue
     if(!normalized){
      for(let j=0;j<16;j++)coarse[j]/=s*s
      if(!normalize(coarse))break
      normalized=true
     }
     for(const t of bucket){
      if(sz>84&&t.type==='item'||sz<32&&t.type==='aug')continue
      const rough=dot(coarse,t.rough)
      if(rough<.84||!sample(x,y,sz))continue
      const score=dot(fine,t.ref)
      if(score>.66)candidates.push({score,x,y,sz,t})
     }
    }
   }
  }
  const visited=new Set()
  for(let c of candidates.sort((a,b)=>b.score-a.score).slice(0,350)){
   const key=c.t.id+'-'+c.x+'-'+c.y+'-'+c.sz
   if(visited.has(key))continue
   visited.add(key)
   const {x,y,sz,t}=c
   let score=c.score
   const d=Math.max(1,Math.round(sz*.045))
   for(let zoom=-1;zoom<=1;zoom++)for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    const u=x+(dx-zoom)*d,v=y+(dy-zoom)*d,w=sz+zoom*2*d
    if(u<0||v<0||u+w>W||v+w>H||!sample(u,v,w))continue
    score=Math.max(score,dot(fine,t.ref))
   }
   if(score>=(t.type==='aug' ? .90 : .885))out.push({x:x+sz/2,y:y+sz/2,sz,score,id:t.id,type:t.type})
  }
  const accepted=[]
  for(const a of out.sort((a,b)=>b.score-a.score)){
   const near=b=>Math.abs(a.x-b.x)<Math.max(a.sz,b.sz)*.48&&Math.abs(a.y-b.y)<Math.max(a.sz,b.sz)*.48
   if(accepted.some(b=>b.id===a.id||near(b)))continue
   if(out.some(b=>near(b)&&b.id!==a.id&&b.score>a.score-.028))continue
   accepted.push(a)
   if(accepted.length===15)break
  }
  return accepted.sort((a,b)=>a.x-b.x).map(x=>x.id)
 }
 self.onmessage=({data})=>{
  try{
   if(data.labels){groups=[];processFrame(data.frame)(data.labels);self.postMessage(true)}
   else self.postMessage(processFrame(data.frame))
  }catch{self.postMessage(null)}
 }
}
