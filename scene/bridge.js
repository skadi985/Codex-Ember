if(wall&&window.chrome?.webview){
 const mask=document.createElement('canvas')
 const host=chrome.webview,node=document.querySelector('.scene'),c=$('field')
 let current=null,rows=[],revision=-1,lastMask=""
 let clicks=true,wallpaper=true,visible=false
 window.wallRest=true
 function applyOptions(){
  window.wallRest=!visible||!wallpaper
  if(!clicks||!visible||!wallpaper)sparks.clear()
  if(window.wallRest)c.style.visibility='hidden'
  else place()
  window.dispatchEvent(new Event('ember-options'))
 }
 function protect(p){
  if(!p.chat){lastMask='';c.style.maskImage='none';return}
  const signature=[innerWidth,innerHeight,devicePixelRatio,p.dark,p.x,p.y,p.w,p.h,rows].join('/')
  if(signature===lastMask)return
  lastMask=signature
  const k=.33,s=k/devicePixelRatio
  mask.width=Math.ceil(innerWidth*k);mask.height=Math.ceil(innerHeight*k)
  const g=mask.getContext('2d')
  g.fillStyle=p.dark?'rgba(255,255,255,.52)':'rgba(255,255,255,.78)';g.fillRect(0,0,mask.width,mask.height)
  g.globalCompositeOperation='destination-out';g.globalAlpha=p.dark?.70:.82;g.filter='blur(1.7px)'
  for(const [x,y,w,h] of rows)g.fillRect(x*s-1.5,y*s-1.3,w*s+3,h*s+2.6)
  // Only the chat is dimmed. Give the thin metal border full exposure.
  g.globalCompositeOperation='source-over';g.globalAlpha=1;g.filter='blur(2px)'
  g.fillStyle='#fff';g.beginPath();g.roundRect(p.x*s-2,p.y*s-2,p.w*s+4,p.h*s+4,9);g.fill()
  c.style.maskSize='100% 100%';c.style.maskImage='url('+mask.toDataURL()+')'
 }
 function place(){
  const p=current
  if(!p||window.wallRest)return
  const s=1/devicePixelRatio
  if(Math.abs(p.viewportW-innerWidth/s)>3||Math.abs(p.viewportH-innerHeight/s)>3){
   c.style.visibility='hidden';return
  }
  const css=n=>(n*s)+'px'
  Object.assign(node.style,{left:css(p.x),top:css(p.y),height:css(p.h),width:css(p.w)})
  root.style.setProperty('--visibility','1')
  if(root.classList.contains('dark')!==p.dark)theme(p.dark)
  protect(p)
  c.style.visibility='visible';field.impulse()
  if(opts.has('inspect')){
   const r=node.querySelector('.composer').getBoundingClientRect()
   host.postMessage('anchor '+[r.x,r.y,r.width,r.height].map(n=>Math.round(n/s)).join(','))
  }
 }
 addEventListener('resize',place)
 host.addEventListener('message',event=>{
  const p=event.data
  if(p.type==='theme'){
   if(current)current.dark=p.dark
   if(root.classList.contains('dark')!==p.dark)theme(p.dark)
   if(current&&!window.wallRest){protect(current);field.impulse()}
   if(opts.has('inspect'))host.postMessage('pulse theme '+(p.dark?'dark':'light'))
  }
  if(p.type==='options'){
   if(typeof p.edgeFog==='boolean')setEdgeFog(p.edgeFog)
   if(clicks!==p.clicks||wallpaper!==p.wallpaper){
    clicks=p.clicks;wallpaper=p.wallpaper;applyOptions()
   }
  }
  if(p.type==='layout'&&p.revision>revision){
   revision=p.revision;current=p;rows=[];place()
  }
  if(p.type==='mask'&&p.revision===revision&&current){rows=p.rows;protect(current)}
  if(visible&&(p.type==='move'||p.type==='tap')){
   const x=p.x/devicePixelRatio,y=p.y/devicePixelRatio
   if(p.type==='tap'){
    if(clicks)sparks.start(x,y)
    if(!wallpaper)return
    const d=$('dragon'),r=d.getBoundingClientRect()
    if(!d.hidden&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)anim?.wakeDragon()
   }else if(wallpaper)field.move({clientX:x,clientY:y,target:document.body})
  }
  if(p.type==='preview'&&visible)anim?.replay()
  if(p.type==='active'){
   visible=p.active;applyOptions()
  }
 })
 window.ready.then(()=>{
  host.postMessage('ready')

 }).catch(()=>host.postMessage('failed'))
}
