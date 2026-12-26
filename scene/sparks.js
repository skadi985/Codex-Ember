// Coordinates in CSS pixels. The same expanding pressure pulse is evaluated
// by the point vertex shader and the fallback canvas renderer.
const wall=opts.has('wall')
if(wall)root.classList.add('wall')
const sparks=(()=>{
 const layer=document.createElement('canvas')
 layer.id='sparks';layer.setAttribute('aria-hidden','true');document.body.append(layer)
 const ctx=layer.getContext('2d'),hits=[],glHits=new Float32Array(24)
 let solo=0
 function clear(){
  cancelAnimationFrame(solo);solo=0;hits.length=0;previous=false;glHits.fill(0)
  ctx.clearRect(0,0,innerWidth,innerHeight)
 }
 function soloTick(now){
  solo=0;if(!window.wallRest)return
  draw(now);if(hits.length)solo=requestAnimationFrame(soloTick)
 }
 let seed=883,ratio=1,previous=false
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const clamp=x=>Math.max(0,Math.min(1,x))
 function resize(){
  ratio=Math.min(2,devicePixelRatio)
  layer.width=Math.round(innerWidth*ratio);layer.height=Math.round(innerHeight*ratio)
  ctx.setTransform(ratio,0,0,ratio,0,0);previous=false
 }
 resize();addEventListener('resize',resize)
 function start(x,y,at=performance.now()){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return
  let parts=[],arcs=[]
  const unit=Math.min(1.12,Math.max(.67,Math.min(innerHeight,innerWidth)/740))
  for(let i=0;i<69;i++){
   let a=rand()*Math.PI*2, speed=(75+rand()**1.25*449)*unit
   parts.push([Math.cos(a)*speed,Math.sin(a)*speed-83*unit,.36+rand()*.77,rand(),rand()*.048])
  }
  for(let n of [102,64]){
   for(let i=0;i<n;i++){
    const a=(i+rand()*.35)*Math.PI*2/n
    arcs.push([Math.cos(a),Math.sin(a),n===102?1:.72,rand(),rand()])
   }
  }
  hits.push({x,y,at,unit,parts,arcs})
  if(hits.length>6)hits.shift()
  if(window.wallRest){if(!solo)solo=requestAnimationFrame(soloTick)}
  else field?.impulse?.()
 }
 function draw(now){
  if(!previous&&!hits.length)return
  ctx.clearRect(0,0,innerWidth,innerHeight)
  previous=hits.length>0;glHits.fill(0)
  for(let i=hits.length-1;i>=0;i--)if(now-hits[i].at>1220)hits.splice(i,1)
  const day=!root.classList.contains('dark')
  ctx.save();ctx.globalCompositeOperation=day?'source-over':'lighter'
  for(let j=0;j<hits.length;j++){
   const h=hits[j],{x,y,unit}=h,t=h.t=Math.max(0,(now-h.at)/1000)
   glHits.set([x,y,t,unit],4*j)
   const R=unit*(8+214*(1-Math.exp(-2.78*t))),life=clamp(1-t/.84)**1.35
   if(life>0){
    const gradient=ctx.createRadialGradient(x,y,0,x,y,R+27)
    gradient.addColorStop(0,'rgba(255,104,12,'+(.51*Math.exp(-14*t))+')')
    gradient.addColorStop(.58,'rgba(246,71,0,.018)')
    gradient.addColorStop(R/(R+27)*.38+.58,day?'rgba(255,49,3,.17)':'rgba(255,94,6,.11)')
    gradient.addColorStop(1,'rgba(255,60,2,0)')
    ctx.globalAlpha=life;ctx.fillStyle=gradient;ctx.fillRect(x-R-28,y-R-28,2*R+56,2*R+56)
    for(const [a,b,k,r,c] of h.arcs){
     let d=R*k+(c-.5)*(2+13*t),s=unit*(day?1.35:1)*(1.6+2.1*r)*(.52+.58*life)
     ctx.globalAlpha=(day?life**.79*(.84+.16*r):life*(.26+.74*r))*(k===1?1:day?.66:.49)
     ctx.fillStyle=day?(c<.29?'#cc2302':r>.68?'#ff6506':'#f23802'):c<.29?'#ff5909':r>.68?'#ffdc58':'#ff9512'
     ctx.fillRect(Math.round(x+d*a-s/2),Math.round(y+d*b-s/2),s,s)
    }
   }
   for(const [vx,vy,end,k,lag] of h.parts){
    let u=t-lag;if(u<0||u>=end)continue
    let drag=(1-Math.exp(-3*u))/3
    let px=x+vx*drag,py=y+vy*drag+(128-147*k)*u*u
    let l=clamp(1-u/end),s=(.85+2.25*k)*unit*(day?1.45:1)
    ctx.globalAlpha=l**(day?.41:.75);ctx.fillStyle=day?(k>.72?'#ff6202':k>.31?'#f53500':'#c42000'):k>.72?'#ffe393':k>.31?'#ffab1f':'#ff5b09'
    ctx.fillRect(px-s*.5,py-s*.5,s,s)
    for(let d=1;d<=4;d++){
     ctx.globalAlpha=l**2*(5-d)*(day?.16:.106)
     ctx.fillRect(px-vx*Math.exp(-3*u)*d*.006,py-(vy*Math.exp(-3*u)+2*(128-147*k)*u)*d*.006,s*.72,s*.72)
    }
   }
  }
  ctx.restore()
 }
 function push(p,x,y){
  for(const h of hits){
   let dx=x-h.x,dy=y-h.y,d=Math.max(1,Math.hypot(dx,dy))
   const z=(8+214*(1-Math.exp(-2.78*h.t))-d/h.unit)/31
   let a=34*h.unit*Math.exp(-z*z)*Math.exp(-2.8*h.t)/d
   p.u+=dx*a*.14;p.v+=dy*a*.14
  }
 }
 return {start,clear,draw,glHits,push,get active(){return hits.length>0}}
})()
