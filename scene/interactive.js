// Project the baked flight onto the full viewport, with contact locked to the actual composer.
function skyFlight(wake) {
 const bounds=__HITS__,button=document.getElementById("dragon"),route=__ROUTE__,pages=Array.from({length:174},(_,i)=>'sky/'+i+'.webp'),images=new Map(),frames=new Float32Array(40),motion=new Float32Array(40)
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
 function ease(a,b,x){let f=clamp((x-a)/(b-a),0,1);return f*f*(3-2*f)}
 const scratch=document.createElement('canvas');scratch.width=512;scratch.height=448
 const painter=scratch.getContext('2d',{willReadFrequently:!wall||opts.has('record')})
 const before=document.createElement('canvas')
 before.width=512;before.height=448
 let loaded=-1,carry=false,lastMix=0
 function page(j){
  if(j>=pages.length||j<0)return
  if(!images.has(j)){
   const entry={img:null,ok:false}
    entry.promise=fetch(pages[j]).then(res=>res.blob()).then(b=>createImageBitmap(b)).then(img=>{
     if(images.get(j)!==entry){img.close();return}
     entry.img=img;entry.ok=true;wake()
    }).catch(err=>{if(images.get(j)===entry){images.delete(j);prepared=-1}console.error(err)})
    images.set(j,entry)
  }
  return images.get(j)
 }
 let prepared=-1
 function prepare(i){
  const j=i>>4
  if(j===prepared&&images.has(j))return images.get(j).promise
  prepared=j
  // Decode the possible next clips before a decision. Keep the first startled
  // pose warm throughout sleep so clicking never waits for a sheet to load.
  const retain=new Set([j,j-1,j+1,j+2])
  if((j>=84&&j<=95)||(j>=138&&j<=161)){
   retain.add(96);retain.add(97)
   if(j>=138&&j<=143){retain.add(98);retain.add(99)}
   if(j>=150&&j<=157){retain.add(100);retain.add(101)}
   if((j>=138?(j-138)%12:j%12)>=10)for(const k of [84,138,150,105])retain.add(k)
  }
  if(j===82||j===83){retain.add(138);retain.add(150);retain.add(96)}
  if(j===172||j===173||j===41)retain.add(132)
  if(j===46||j===47||j===132){retain.add(103);retain.add(104)}
  if(j>=132&&j<138){retain.add(103);retain.add(104);if(j>=136)for(const k of [132,48,78,120,162])retain.add(k)}
  if([46,47,76,77,118,119,130,131].includes(j))retain.add(132)
  for(const k of images.keys()){
   if(retain.has(k)||(j>=132&&j<138&&k>=132&&k<138)||(j>=84&&j<96&&k>=84&&k<96))continue
   images.get(k).img?.close();images.delete(k)
  }
  for(const k of retain)if(k!==j-1)page(k)
  return page(j).promise
 }
 const index=i=>clamp(i,0,2783)
 window.skyReadyAt=t=>prepare(index(Math.floor((t-8)*48+1e-6)))
 function point(t,r){
  const p=clamp((t-8)*48+1e-6,0,2783),key=Math.floor(p),i=index(key)
  const a=route[i],b=route[index(key+1)],lerp=j=>a[j]+(b[j]-a[j])*(p-key)
  const z=lerp(2)*r.width
  const lock=ease(19.7,20.93,t)
  // Enter through the viewport roof, using the original right-hand banking arc.
  let x=innerWidth*lerp(0),y=r.top*lerp(1)
  const softMax=(v,w)=>.5*(v+w+Math.hypot(v-w,14))
  const gutter=.392*z+6
  x=innerWidth-softMax(innerWidth-softMax(x,gutter),gutter)
  y+=(softMax(y,.30*z+7)-y)*ease(8.57,9.21,t)
  x=x*(1-lock)+(r.left+r.width*.541)*lock
  y=y*(1-lock)+(r.top-300*z/1140)*lock
  if(t>=24)x+=lerp(10)*r.width*.72/1140
  const phase=lerp(4)/6.2831853
  const beat=Math.exp(-1*(((phase+.274)%1-.5)/.169)**2)
  const amp=lerp(8)*(.11+(1-lerp(7))*(.24+.65*beat))*(1-ease(20.7,21.6,t))
  return {x,y,z,cy:y+(300-lerp(3))*z/1140,amp,bank:lerp(6),span:.45+.55*Math.abs(Math.cos(lerp(5))),i}
 }
 function sample(t,r){
  const visibility=1
  if(t<1.25)t=42+22/48+Math.max(0,t-17/24)
  if(t<7.45){button.hidden=true;if(images.size){for(const p of images.values())p.img?.close();images.clear();prepared=loaded=-1}return null}
  const p=point(t,r)
  const touch=['sleep','perch'].includes(root.dataset.state)
  button.hidden=!touch
  if(touch){
   const [l,top,right,bottom]=bounds[Math.max(p.i-768,0)]
   const size=p.z/512
   const h=Math.max(40,(bottom-top)*size+8)
   Object.assign(button.style,{left:(p.x+(l-256)*size-3)+'px',top:(r.top-h)+'px',width:((right-l)*size+6)+'px',height:h+'px'})
  }
  prepare(p.i)
  if(t<8)return null
  const j=p.i>>4
  const entry=images.get(j)
  // Account for the display clock between baked poses. Never sample
  // across an unrelated clip or mix two disconnected branches.
  const i=p.i
  const gentle=i>=768&&i<959||i>=1248&&i<1535||i>=1680&&i<2591
  const adjacent=gentle&&![1919,2111,2207,2399].includes(i)&&images.get((i+1)>>4)
  const mix=adjacent?.ok?clamp(Math.round(((t-8)*48-i)*128)/128,0,1):0
  if(entry.ok&&(loaded!==i||mix!==lastMix)){
   if(p.i>=1536&&p.i<1650&&(p.i-1536)%38<5){
    if((loaded>=1344&&loaded<1536)||(loaded>=2208&&loaded<2592)){
     const copy=before.getContext('2d');copy.clearRect(0,0,512,448);copy.drawImage(scratch,0,0);carry=true
    }
   }else carry=false
   const k=p.i%16
   painter.clearRect(0,0,512,448)
   if(mix){painter.save();painter.globalAlpha=1-mix}
   painter.drawImage(entry.img,k%4*512,(k>>2)*448,512,448,0,0,512,448)
   if(mix){
    const n=(i+1)%16
    painter.globalCompositeOperation='lighter';painter.globalAlpha=mix
    painter.drawImage(adjacent.img,n%4*512,(n>>2)*448,512,448,0,0,512,448)
    painter.restore()
   }
   lastMix=mix
   if(carry){
    const f=ease(0,4,(p.i-1536)%38)
    painter.save();painter.globalCompositeOperation='destination-in';painter.globalAlpha=f
    painter.fillRect(0,0,512,448);painter.globalCompositeOperation='lighter'
    painter.globalAlpha=1-f;painter.drawImage(before,0,0);painter.restore()
   }
   loaded=p.i
  }
  if(loaded<0||(!entry.ok&&Math.abs(loaded-p.i)>12&&t<22))return null
  if(t>=8&&t<21.8)for(let i=0;i<10;i++){
   const age=i*.074,a=point(t-age,r),b=point(t-age-.085,r)
   frames.set([a.x,a.cy,a.z,a.amp*ease(8,8.51,t-age)],i*4)
   motion.set([a.x-b.x,a.cy-b.cy,a.bank,a.span],i*4)
  }
  // Unpack the additional left tail margin without moving the camera.
  const pad=loaded>=1028&&loaded<1122?64:0
  const lens=loaded>=528&&loaded<672?.8:1
  return {...p,x:p.x-pad*p.z/512,z:p.z/lens,visibility,frames,motion,scratch,loaded,stamp:loaded+lastMix}
 }
 return sample
}
// 8 approach samples and 62 unique frames. The lens stays fixed in desktop
// layouts. Only very tall portrait views need extra clearance above the plate.
function departure(t,r){
 const elapsed=t*48-320
 if(elapsed<0||elapsed>=70)return null
 const frame=Math.floor(elapsed+1e-6)
 const progress=Math.max(0,(elapsed-8)/47)
 const offset=Math.max(0,r.top+6-1.36*r.width)*progress**2
 const n=Math.max(0,elapsed-8)
 const height=260+5.45*n+.135*n*n+.83*Math.max(0,n-30)**2
 return {frame:Math.min(frame,69),offset,height:height+offset*880/r.width,elapsed}
}
const departingDragon=new Image()
departingDragon.src='climb.webp'
function particleField(canvas,art,raw,bounce,spray){
 const box=document.querySelector('.composer')
 const gl=canvas.getContext('webgl2',{alpha:wall,antialias:false,preserveDrawingBuffer:!wall||opts.has("record")})
 const flowURL='flow.webp'
 if(gl)canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  window.chrome?.webview?.postMessage('context-lost')
 })
 if(!gl)return simpleField(canvas,art,flowURL,new Uint16Array(raw.buffer),spray,bounce)
 const program=gl.createProgram()
 function stage(type,src,target=program){
  const sh=gl.createShader(type); gl.shaderSource(sh,src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(target,sh)
 }
 stage(gl.VERTEX_SHADER,`#version 300 es
 void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`)
 stage(gl.FRAGMENT_SHADER,`/*SHADER*/`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const cloud=gl.createProgram()
 stage(gl.VERTEX_SHADER,`/*DOTS*/`,cloud)
 stage(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec4 colour;in float core,widthPx;out vec4 pixel;
 void main(){
   float d=length(gl_PointCoord-.5)*widthPx;
   float a=colour.a*(1.-smoothstep(core-.63,core+.63,d));
   pixel=vec4(colour.rgb*a,a);
 }`,cloud)
 gl.linkProgram(cloud)
 if(!gl.getProgramParameter(cloud,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(cloud))
 const target=gl.createFramebuffer(),dotsMap=gl.createTexture()
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,dotsMap)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 let cols,count,space,timer=0,vx=0,vy=0,power=0,velocity=0;
 let loc={}
 const at=n=>loc[n]??=gl.getUniformLocation(program,n)
 for(let i=1;i>=0;i--){
   gl.activeTexture(gl.TEXTURE0+i)
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,i?gl.REPEAT:gl.CLAMP_TO_EDGE)
   for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR)
   if(i){let seed=398;const r=Uint8Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24))
   gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,r)}
 }
 gl.uniform1i(at('grain'),1)
 gl.uniform1i(at('film'),0);gl.uniform1i(at('particles'),3)
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.uniform1i(at('flux'),2)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
 gl.activeTexture(gl.TEXTURE0)
 let flux=new Image();flux.src='light.webp'
 window.fluxReady=flux.decode().then(()=>{
   gl.activeTexture(gl.TEXTURE2)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,flux)
   gl.activeTexture(gl.TEXTURE0);wake()
 })
 gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
 gl.uniform1i(at('outbound'),9);gl.uniform1i(at('shadowField'),10)
 gl.activeTexture(gl.TEXTURE0)
 window.fluxReady=Promise.all([window.fluxReady,departingDragon.decode().then(()=>{
  gl.activeTexture(gl.TEXTURE9)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,departingDragon)
  gl.activeTexture(gl.TEXTURE0);wake()
 })])
 const pilot=skyFlight(wake)
 const flight=gl.createProgram()
 stage(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 uniform vec2 windowSize;
 uniform vec3 loc;
 out vec2 uv;
 void main(){
  uv=vec2(gl_VertexID%2,gl_VertexID/2);
  vec2 pos=loc.xy+(uv-.5)*loc.z*vec2(1.,.875);
  gl_Position=vec4(2.*pos/windowSize*vec2(1.,-1.)+vec2(-1.,1.),0.,1.);
 }`,flight)
 stage(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 uniform sampler2D painted,shadowField;
 uniform float pose;
 float occlusion(float n,vec2 p){
  vec2 tile=vec2(mod(n,53.),floor(n/53.));
  return texture(shadowField,(tile+clamp(p,vec2(.005),vec2(.995)))/vec2(53.,56.)).r;
 }
 uniform float opacity;
 uniform float dark,coloured,scale,edge,clock,pitch;
 uniform vec2 windowSize;
 uniform vec3 loc;
 in vec2 uv;
 out vec4 result;
 void main(){
  vec4 c=texture(painted,uv);

  // Identical screen-space sampling, transfer curve and dot response to
  // lighting.glsl. Use the composer's dimensions even in the airborne pass.
  vec2 cell=vec2(gl_FragCoord.x,windowSize.y*scale-gl_FragCoord.y);
  vec2 center=(floor(cell/pitch)+.5)*pitch;
  vec2 shift=(center-cell)/(scale*loc.z*vec2(1.,.875));
  vec2 samplePos=uv+shift;
  vec4 q=texture(painted,samplePos);
  // Pre-filter at the actual halftone pitch to avoid crawling wing highlights.
  vec2 s=.229*pitch/(scale*loc.z*vec2(1.,.875));
  vec4 area=.25*(texture(painted,samplePos+s)+texture(painted,samplePos-s)+texture(painted,samplePos+vec2(s.x,-s.y))+texture(painted,samplePos-vec2(s.x,-s.y)));
  q=mix(q,area,.45*smoothstep(3.,5.,pitch));
  float value=dot(q.rgb,vec3(.28,.54,.18))*q.a;
  float energy=pow(max(0.,value-.037)*1.039,.71);
  float r=.508*pow(energy,.53);
  float dist=length(cell-center)/pitch;
  float dotAlpha=(1.-smoothstep(r-.54/pitch,r+.54/pitch,dist))*smoothstep(0.,.23,energy);
  float ink=mix(energy*.91,dotAlpha,smoothstep(2.,3.75,pitch));
  vec3 white=mix(vec3(.065,.076,.096),vec3(.952,.96,.969),dark);
  float hot=smoothstep(6.,7.7,clock)*(1.-smoothstep(8.2,10.95,clock));
  white=mix(white,vec3(1.,.891,.736),hot*dark*uv.y);
  if(dark<.5&&coloured<.5){
   float lo=floor(pose);
   float shadow=mix(occlusion(lo,samplePos),occlusion(min(2783.,lo+1.),samplePos),fract(pose));
   float shape=max(.805*smoothstep(.27,.61,shadow),smoothstep(.395,.88,q.a));
   float tone=pow(clamp(value*1.38,0.,1.),.59);
   float radius=mix(.472,.218,tone);
   float printDot=1.-smoothstep(radius-.44/pitch,radius+.44/pitch,dist);
   float body=shape*(.055+.945*printDot)*(.98-.15*tone);
   vec3 blue=mix(vec3(.082,.147,.228),vec3(.203,.371,.495),tone);
   blue=mix(blue,vec3(.53,.18,.043),hot*uv.y*.48);
   float a=body*opacity*smoothstep(-1.,0.,edge+(.5-uv.y)*loc.z*.875);
   result=vec4(blue*a,a);return;
  }
  float cover=.58*smoothstep(.04,.23,value)*dark;
  float alpha=mix(ink+cover*(1.-ink),c.a,coloured);
  vec3 colour=mix(white*ink/max(.001,alpha),c.rgb,coloured);
  alpha*=opacity*smoothstep(-1.,0.,edge+(.5-uv.y)*loc.z*.875);
  result=vec4(colour*alpha,alpha);
 }`,flight)
 gl.linkProgram(flight)
 if(!gl.getProgramParameter(flight,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(flight))
 const skyLoc={},sv=n=>skyLoc[n]??=gl.getUniformLocation(flight,n)
 gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR)
 for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
 gl.activeTexture(gl.TEXTURE0)
 // One R8 occlusion field covers the whole sequence. Decode once, with
 // no extra uploads or texture sampling on the dark rendering path.
 gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(const n of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,n,gl.LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(1))
 gl.activeTexture(gl.TEXTURE0)
 async function shadows(){
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<6784||!window.DecompressionStream)return
  const compressed=(await fetch('shade.bin')).body
  const bytes=new Uint8Array(await new Response(compressed.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  if(bytes.length!==6784*6272)throw Error('incomplete occlusion field')
  gl.activeTexture(gl.TEXTURE10)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,6784,6272,0,gl.RED,gl.UNSIGNED_BYTE,bytes)
  gl.activeTexture(gl.TEXTURE0);wake()
 }
 let shadePromise,releaseShade
 window.prepareLight=()=>{
  clearTimeout(releaseShade)
  return shadePromise??=shadows().catch(e=>{console.warn(e);shadePromise=null})
 }
 window.releaseLight=()=>{
  clearTimeout(releaseShade)
  releaseShade=setTimeout(async()=>{
   await shadePromise
   if(!root.classList.contains('dark'))return
   gl.activeTexture(gl.TEXTURE10)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(1))
   gl.activeTexture(gl.TEXTURE0)
   shadePromise=null
  },10000)
 }

 let lastPose=-1
 function composite(f,r,t){
  gl.useProgram(flight)
  if(lastPose!==f.stamp){
   gl.activeTexture(gl.TEXTURE8)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,f.scratch)
   gl.activeTexture(gl.TEXTURE0);lastPose=f.stamp
  }
  gl.uniform1i(sv('shadowField'),10);gl.uniform1f(sv('pose'),f.stamp)
  gl.uniform1f(sv('opacity'),f.visibility);gl.uniform1i(sv('painted'),8);gl.uniform1f(sv('clock'),t)
  gl.uniform1f(sv('scale'),canvas.width/innerWidth)
  gl.uniform1f(sv('pitch'),Math.max(3,Math.round(r.width*canvas.width/innerWidth/392)))
  gl.uniform1f(sv('edge'),t>20.4||t<1.25?r.top-f.y:innerHeight)
  gl.uniform1f(sv('coloured'),0)
  gl.uniform1f(sv('dark'),root.classList.contains('dark')?1:0)
  gl.uniform2f(sv('windowSize'),innerWidth,innerHeight)
  gl.uniform3f(sv('loc'),f.x,f.y,f.z)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  gl.disable(gl.BLEND);gl.useProgram(program)
 }
 const grit=gl.createProgram()
 stage(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 precision highp usampler2D;
 uniform usampler2D bank;
 uniform sampler2D lightBank;
 uniform vec2 viewport;
 uniform vec4 bar;
 uniform float clock;
 out vec2 st;
 out float radius,light,streak,seed,bend;
 flat out int kind;
 flat out vec4 incident;
 void main(){
   int id=gl_InstanceID;
   float k=clamp(clock*24.-24.,0.,238.999);
   int f=int(k);
   vec4 a=vec4(texelFetch(bank,ivec2(id,f),0)),b=vec4(texelFetch(bank,ivec2(id,f+1),0));
   if(a.z+b.z<.5){gl_Position=vec4(3.,3.,0.,1.);return;}
   vec4 ca=texelFetch(lightBank,ivec2(id,f),0),cb=texelFetch(lightBank,ivec2(id,f+1),0);
   if(a.z<.5){a.xyw=b.xyw;ca=cb;}
   if(b.z<.5){b.xyw=a.xyw;cb=ca;}
   float u=fract(k);
   vec4 p=mix(a,b,u);
   vec4 prev=vec4(texelFetch(bank,ivec2(id,max(0,f-1)),0));
   vec4 next=vec4(texelFetch(bank,ivec2(id,min(239,f+2)),0));
   vec2 ab=b.xy-a.xy;
   vec2 v0=prev.z>.5?(b.xy-prev.xy)*.5:ab,v1=next.z>.5?(next.xy-a.xy)*.5:ab;
   vec2 center=(p.xy-32768.+u*(1.-u)*mix(v0-ab,ab-v1,u))/16.;
   vec2 vel=(mix(v0,v1,u)+3.*u*(1.-u)*(2.*ab-v0-v1))/16.;
   vec2 dir=normalize(vel+vec2(.001,.002));
   vec2 tangent=vec2(-dir.y,dir.x);
   vec2 corner=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
   seed=fract(float(id)*.754877);
   kind=id<112?1:id<248?2:id<1344?0:3;
   radius=p.w/256.;
   light=p.z/65535.;
   vec4 sampleLight=mix(ca,cb,u);
   vec3 ray=sampleLight.xyz*2.-1.;
   incident=vec4(ray,sampleLight.a);
   float blur=smoothstep(3.,13.,radius);
   float r=radius*(1.+.63*blur);
   float reach=kind==3?min(20.,length(vel)*(.16+.17*seed)):min(17.,length(vel)*(.026+.046*seed));
   bend=kind==3?clamp(dot((v1-v0)/16.,tangent)*.24/max(.6,r),-1.5,1.5):0.;
   if(kind==3)r*=1.19;
   streak=reach/max(r,.4);
   st=corner*vec2(kind==3?3.32:1.78,1.78+streak);
   vec2 off=(tangent*st.x+dir*st.y)*r;
   if(kind==1||kind==2){
    st=corner;
    float angle=seed*3.1+clock*(seed-.5)*1.32;
    mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    off=rot*(st*radius*vec2(1.26,.97));
    incident.xy=transpose(rot)*ray.xy;
   }else{
    incident.xy=vec2(dot(ray.xy,tangent),dot(ray.xy,dir));
    light*=mix(.98,.36,blur)*(.64+.36*seed);
   }
   vec2 point=bar.xy+(center+off)*(bar.z/880.)*vec2(1.,-1.);
   gl_Position=vec4(point/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 }`,grit)
 stage(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec2 st;
 in float radius,light,streak,seed,bend;
 flat in int kind;
 flat in vec4 incident;
 uniform float dark,clock;
 uniform sampler2D grain;
 out vec4 result;
 float noise(vec2 q){return texture(grain,q/256.).r;}
 void main(){
   vec3 silver=mix(vec3(.12,.19,.27),mix(vec3(.43,.63,.83),vec3(.91,.97,1.),seed),dark);
   float a;
   vec3 ray=incident.xyz;
   float E=incident.a;
   if(kind==1||kind==2){
    float d=length(st);
    if(d>1.)discard;
    vec2 q=st*vec2(2.85,2.58)+seed*120.+vec2(clock*(seed-.5),clock*.67);
    float curl=noise(q);
    q+=vec2(curl,noise(q+18.))*.94;
    float w=.41*curl+.32*noise(q*2.4+curl)+.18*noise(q*5.87+2.7*curl)+.09*noise(q*13.3);
    float density=(1.-smoothstep(.05,1.,d))*smoothstep(.2,.78,w);
    a=light*density*(kind==2?1.13:1.);
    vec3 ambient=mix(vec3(.18,.32,.43),vec3(.44,.62,.79),dark);
    if(kind==2)ambient=mix(vec3(.24,.20,.17),vec3(.14,.165,.206),dark);
    float lit=E*(.42+1.18*dot(ray.xy,st)+.31*ray.z+.82*(w-.38));
    silver=mix(ambient,ambient*.44,E)+vec3(1.,.595,.292)*max(0.,lit)*1.23;
    silver+=vec3(.15,.27,.36)*smoothstep(.51,.98,lit);
   }else{
    float tail=clamp(.5-.5*st.y/max(streak,.001),.0,1.);
    vec2 local=vec2(st.x-bend*tail*tail,sign(st.y)*max(0.,abs(st.y)-streak));
    float d=length(local);
    float soft=smoothstep(2.,9.,radius);
    float core=1.-smoothstep(.25-.22*soft,1.+soft*.56,d);
    a=light*(core*.86+.14*exp(-1.35*d*d))*(1.-smoothstep(1.5,1.72,d));
    vec3 normal=normalize(vec3(local,sqrt(max(.005,1.-d*d))));
    float lambert=max(0.,dot(normal,ray));
    vec3 ash=mix(vec3(.15,.114,.097),vec3(.61,.53,.42),seed);
    vec3 lit=ash*(.24+.37*E)+vec3(1.,.591,.26)*E*(.48+1.24*lambert);
    silver=mix(silver,lit,smoothstep(.0,.32,E));
    if(kind==3){
     a=light*(1.4*core+.47*exp(-.42*d*d))*(1.-.84*tail*tail);
     a=min(1.,a);
     silver=mix(vec3(1.,.168,.012),vec3(1.,.92,.48),smoothstep(.32,.85,light+.39*seed)*(1.-.85*tail)*(1.-smoothstep(.0,.88,d)));
    }
   }
   if(dark<.5){
    float hot=smoothstep(3.93,4.32,clock)*(1.-smoothstep(8.12,10.44,clock));
    if(kind==1||kind==2){
     silver=mix(vec3(.53,.72,.84),vec3(1.,.44,.21),hot);
     a*=.14+.28*E;
    }else if(kind==3){
     silver=mix(vec3(.76,.035,.002),vec3(1.,.275,.008),seed);
     a=min(1.,a*2.);
    }else{
     silver=mix(vec3(.29,.52,.68),mix(vec3(.83,.071,.008),vec3(1.,.36,.02),seed),max(hot,smoothstep(.0,.27,E)));
     a=min(1.,a*mix(.63,1.52,hot)*(1.-.80*smoothstep(2.,8.,radius)));
    }
   }
   result=vec4(clamp(silver,0.,1.)*a,a);
 }`,grit)
 gl.linkProgram(grit)
 if(!gl.getProgramParameter(grit,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(grit))
 const gritLoc={},av=n=>gritLoc[n]??=gl.getUniformLocation(grit,n)
 gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1536,240,0,gl.RGBA,gl.UNSIGNED_BYTE,bounce)
 gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16UI,1536,240,0,gl.RGBA_INTEGER,gl.UNSIGNED_SHORT,spray)
 gl.activeTexture(gl.TEXTURE0)
 const embers=gl.createProgram();
 stage(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 precision highp usampler2D;
 uniform usampler2D bank;
 uniform vec2 viewport;
 uniform vec4 bar;
 uniform float clock,ratio;
 out vec2 local;
 out float alpha,heatV;
 void main(){
  int id=gl_InstanceID;
  float n=clamp(clock*48.-192.,0.,334.99);
  int frame=int(n);
  vec4 a=vec4(texelFetch(bank,ivec2(id,frame),0)),b=vec4(texelFetch(bank,ivec2(id,frame+1),0));
  if(a.z+b.z<.5){gl_Position=vec4(3.,3.,0.,1.);return;}
  if(a.z<.5)a.xyw=b.xyw;if(b.z<.5)b.xyw=a.xyw;
  vec4 data=mix(a,b,fract(n));
  vec2 p=(data.xy-32768.)/16.;
  vec2 vel=(b.xy-a.xy)/16.;
  float heft=data.w/65535.;
  float fade=data.z/65535.;
  float seed=fract(float(id)*.61803);
  vec2 perp=normalize(vel+vec2(.003,.001));
  int corner=gl_VertexID;
  local=vec2(corner%2,corner/2)*2.-1.;
  float z=.35+heft*.62+seed*.55;
  float elongate=clamp(length(vel)*.46,0.,6.);
  vec2 point=bar.xy+p*bar.z/880.*vec2(1.,-1.);
  vec2 offset=(local.x*vec2(-perp.y,perp.x)*z*3.5+local.y*perp*(elongate+z*3.6))*max(.52,bar.z/880.);
  gl_Position=vec4((point+offset*vec2(1.,-1.))/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  alpha=fade*((.40+seed*.55)*(.44+.56*smoothstep(42.,144.,p.y)))*(.82+.16*sin(15.*clock+seed*64.));
  heatV=fade*.75+.27*seed;
 }`,embers)
 stage(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec2 local;
 in float alpha,heatV;
 uniform float daylight;
 out vec4 result;
 void main(){
  float d=length(local);
  vec3 col=mix(vec3(1.,.15,.008),vec3(1.,.59,.075),smoothstep(.1,.86,heatV));
  col=mix(col,vec3(1.,.97,.74),smoothstep(.62,1.,heatV)*(1.-smoothstep(.0,.25,d)));
  if(daylight>.5)col=mix(vec3(.80,.031,.003),vec3(1.,.265,.01),heatV);
  float a=alpha*(1.+.45*daylight)*(exp(-12.*d*d)+.21*exp(-3.8*d*d))*(1.-smoothstep(.64,1.,d));
  if(daylight>.5)a=min(1.,a*1.55+alpha*(1.-smoothstep(.17,.38,d))*.46);
  result=vec4(col*a,a);
 }`,embers)
 gl.linkProgram(embers)
 if(!gl.getProgramParameter(embers,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(embers))
 const emberLoc={},ev=n=>emberLoc[n]??=gl.getUniformLocation(embers,n)
 gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)

 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16UI,768,336,0,gl.RGBA_INTEGER,gl.UNSIGNED_SHORT,new Uint16Array(raw.buffer))
 gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,0,255]))
 gl.uniform1i(at('gustAtlas'),4);gl.activeTexture(gl.TEXTURE0)
 const gustImg=new Image()
 gustImg.src=flowURL
 window.fluxReady=Promise.all([window.fluxReady,gustImg.decode().then(()=>{
   gl.activeTexture(gl.TEXTURE4)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,gustImg)
   gl.activeTexture(gl.TEXTURE0);wake()
 })])
 let prev=0,raf=0,dirty=true,span=0,enabled=true,mx=-3e3,my=-3e3,tx=mx,ty=my,prevHeat=false
 const trace=[[4.22,.10],[4.77,.14],[5.04,.24],[5.25,.34],[5.5,.52],[5.71,.61],[5.94,.74],[6.22,.83],[6.54,.92],[6.81,.97]]
 function contact(t){
  for(let i=1;i<trace.length;i++){
   let [a,u]=trace[i-1],[b,v]=trace[i];if(t<=b)return u+(v-u)*Math.max(0,(t-a)/(b-a))
  }
  return .97
 }
 let oldSize="",stillGrid=false
 function configure(){
  let dpr=Math.min(2,devicePixelRatio,Math.sqrt((wall?2650000:4200000)/(innerWidth*innerHeight)))
  const key=innerWidth+'/'+innerHeight+'/'+dpr
  if(oldSize===key){stillGrid=false;wake();return}
  oldSize=key;stillGrid=false
  canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr)
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.uniform2f(at('vp'),canvas.width,canvas.height)
  gl.uniform2f(at('scale'),canvas.width/innerWidth,canvas.height/innerHeight)
  space=Math.min(17,Math.max(10.5,innerWidth/88))
  cols=Math.ceil(innerWidth/space)+10;count=(Math.ceil(innerHeight/space)+10)*cols
  gl.activeTexture(gl.TEXTURE3)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.bindFramebuffer(gl.FRAMEBUFFER,target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,dotsMap,0)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0)
  dirty=true;wake()
 }
 let dotLoc={};const point=n=>dotLoc[n]??=gl.getUniformLocation(cloud,n)
 function paint(now){
  sparks.draw(now)
  const dt=Math.max(0,Math.min(50,now-prev));prev=now;
  const r=box.getBoundingClientRect()
  const t=timer/24,sky=pilot(t,r),out=departure(t,r)
  gl.uniform2f(at('departure'),out?.frame??-1,(out?.offset||0)*880/r.width)
  if(dirty){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art)
   dirty=false
  }
  gl.uniform4f(at('rect'),r.left+r.width*.5,r.top,r.width,r.height)
  gl.uniform1f(at('radius'),24)
  gl.uniform1f(at('t'),t)
  // Ease the dark stage in during the one preparatory beat.
  const ramp=t>=40&&t<43?(t<42+22/48?((t-40)*48+1e-5)%38/38:((t-42)*48-22)/26):0
  gl.uniform1f(at('overlay'),wall?1:0)
  gl.uniform1f(at('lift'),Math.min(1,Math.max(0,ramp)))
  gl.uniform1f(at('hit'),contact(t))
  gl.uniform1f(at('dots'),1)
  gl.uniform1f(at('pearlMode'),1)
  gl.uniform1f(at('dark'),root.classList.contains('dark')?1:0)
  gl.uniform1f(at('onGrid'),enabled?1:0)
  gl.uniform1f(at('edgeFog'),edgeFog?1:0)
  // Exact critically damped spring for cursor position and activation.
  const dtSec=dt*.001
  const e=Math.exp(-30*dtSec),k=30
  const dx=mx-tx,dy=my-ty,ax=vx+k*dx,ay=vy+k*dy
  mx=tx+(dx+ax*dtSec)*e;vx=(vx-k*ax*dtSec)*e
  my=ty+(dy+ay*dtSec)*e;vy=(vy-k*ay*dtSec)*e
  span=Math.max(0,span-dt)
  let goal=span>0&&enabled&&!sparks.active?1:0,omega=goal?24:11
  let wd=Math.exp(-omega*dtSec),diff=power-goal,acc=velocity+omega*diff
  power=goal+(diff+acc*dtSec)*wd;velocity=(velocity-omega*acc*dtSec)*wd
  // Reuse the settled dot field until a mouse/flight/layout event changes it.
  const quiet=wall&&t>=22&&enabled&&!span&&power<.0001&&!sparks.active
  if(!quiet||!stillGrid){
  gl.bindFramebuffer(gl.FRAMEBUFFER,target)
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
  if(enabled){
   gl.useProgram(cloud)
   gl.uniform1i(point('gustAtlas'),4);gl.uniform1i(point('grain'),1);gl.uniform1i(point('flux'),2)
   gl.uniform2f(point('vp'),canvas.width,canvas.height)
   gl.uniform2f(point('scale'),canvas.width/innerWidth,canvas.height/innerHeight)
   gl.uniform1f(point('spacing'),space);gl.uniform1f(point('cols'),cols)
   gl.uniform4f(point('rect'),r.left+r.width*.5,r.top,r.width,r.height)
   gl.uniform1f(point('dark'),root.classList.contains('dark')?1:0)
   gl.uniform1f(point('pearlMode'),1)

   gl.uniform2f(point('outboundMotion'),out?.elapsed||0,out?.height||0)
   gl.uniform1f(point('cruising'),sky&&t>=8&&t<21.8?1:0)
   if(sky&&t>=8&&t<21.8){gl.uniform4fv(point('trail[0]'),sky.frames);gl.uniform4fv(point('course[0]'),sky.motion)}
   gl.uniform1f(point('hit'),contact(t));gl.uniform1f(point('t'),t)
   gl.uniform4fv(point('waves[0]'),sparks.glHits)
   gl.uniform3f(point('mouse'),mx,my,power)
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   gl.drawArrays(gl.POINTS,0,count);gl.disable(gl.BLEND)
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program)
  stillGrid=quiet
  }
  gl.drawArrays(gl.TRIANGLES,0,3);
  if(enabled&&t>1.69&&t<10.93){
   gl.useProgram(grit);gl.uniform1i(av('lightBank'),7);gl.uniform1i(av('bank'),6);gl.uniform1i(av('grain'),1)
   gl.uniform2f(av('viewport'),innerWidth,innerHeight)
   gl.uniform4f(av('bar'),r.left+.5*r.width,r.top,r.width,r.height)
   gl.uniform1f(av('clock'),t);gl.uniform1f(av('dark'),root.classList.contains('dark')?1:0)
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1536)
   gl.disable(gl.BLEND);gl.useProgram(program)
  }
  if(enabled&&t>=4&&t<11){
   gl.useProgram(embers);gl.uniform1i(ev('bank'),5)
   gl.uniform2f(ev('viewport'),innerWidth,innerHeight)
   gl.uniform4f(ev('bar'),r.left+r.width*.5,r.top,r.width,r.height)
   gl.uniform1f(ev('daylight'),root.classList.contains('dark')?0:1);gl.uniform1f(ev('clock'),t)
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,768)
   gl.disable(gl.BLEND);gl.useProgram(program)
  }
  if(sky)composite(sky,r,t)
  let heated=t>4.5&&t<10.9
  if(prevHeat!==heated){root.classList.toggle('heated',heated);prevHeat=heated}
 }
 // Phase-locked pacing on high refresh displays. Leave export and offline
 // rendering under their own clock. Skip missed slots without a catch-up burst.
 const paced=wall&&!opts.has('record'),inspect=opts.has('inspect')&&window.chrome?.webview
 let deadline=0,prior=0,delays=[],due=0
 function draw(ts){
  raf=0
  if(window.wallRest){prior=deadline=0;return}
  if(paced){
   const state=root.dataset.state
   const quiet=!span&&power<.001&&!sparks.active
   const step=1000/(quiet&&state==='sleep'?24:quiet&&state==='perch'?30:60)
   if(ts<deadline-1.2){wake();return}
   deadline=ts-deadline>=step?ts+step:deadline+step
  }
  paint(ts)
  if(inspect){
   if(prior)delays.push(ts-prior)
   prior=ts
   if(!due)due=ts+5000
   if(ts>=due&&delays.length){
    delays.sort((a,b)=>a-b)
    const fps=(1000*delays.length/delays.reduce((a,b)=>a+b,0)).toFixed(1)
    inspect.postMessage('pulse '+root.dataset.state+' fps '+fps+' p95 '+delays[Math.floor(.95*delays.length)].toFixed(1)+' max '+delays.at(-1).toFixed(1)+' >33ms '+delays.filter(v=>v>33.5).length+'/'+delays.length)
    delays=[];due=ts+5000
   }
  }
  if(span>0||power>.001||sparks.active)wake()
 }
 function wake(){if(!raf&&!window.wallRest)raf=requestAnimationFrame(draw)}
 function move(e){
  if(!enabled||matchMedia('(prefers-reduced-motion: reduce)').matches||e.target.closest?.('.player,.composer'))return
  tx=e.clientX;ty=e.clientY;if(!span&&power<.002){mx=tx;my=ty;vx=vy=0}span=410;wake()
 }
 document.addEventListener('pointerleave',()=>{span=0;wake()});root.classList.add('furnace')
 addEventListener('pointermove',move,{passive:true})
 addEventListener('resize',configure);addEventListener('scroll',wake);new ResizeObserver(configure).observe(box);configure()
 return {impulse(){stillGrid=false;deadline=0;wake()},paint,move,time(n){timer=n;wake()},frame(n){timer=n;dirty=true;wake()},toggle(){enabled=!enabled;wake();return enabled}}
}
function simpleField(canvas,art,flowURL,ash,spray,bounce){
 const pilot=skyFlight(wake)
 function renderSky(f){
  const bar=box.getBoundingClientRect(),out=departure(sceneFrame/24,bar)
  if(out&&departingDragon.complete&&departingDragon.naturalWidth){
   const h=bar.width*1.36
   c.save();c.globalAlpha=1
   if(!root.classList.contains('color'))c.filter=root.classList.contains('dark')?'grayscale(1) brightness(1.21)':'grayscale(1)'
   c.drawImage(departingDragon,384*(out.frame%10),512*Math.floor(out.frame/10),384,512,bar.left-.01*bar.width,bar.top-h-out.offset,bar.width*1.02,h)
   c.restore()
  }
  if(!f)return
  c.save();c.globalAlpha=1
  c.globalAlpha=f.visibility; c.drawImage(f.scratch,f.x-f.z*.5,f.y-f.z*.4375,f.z,f.z*.875)
  c.restore()
 }
 const c=canvas.getContext('2d'),box=document.querySelector('.composer');
 const tau=Math.PI*2,{sin,cos,sqrt,exp,min,max,abs}=Math;
 let width,height,r,dpr,space,pts=[],seed=42,sceneFrame=0,last=0,live=0,ptr={x:-500,y:-500},enabled=true,raf=0,red=matchMedia('(prefers-reduced-motion:reduce)');
 const sat=x=>min(1,max(0,x)),sm=x=>(x=sat(x),x*x*(3-2*x));
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 let atlas=null
 const img=new Image();img.src=flowURL
 window.fluxReady=img.decode().then(()=>{
   let sheet=document.createElement('canvas');sheet.width=img.width;sheet.height=img.height
   const cpu=sheet.getContext('2d');cpu.drawImage(img,0,0)
   atlas=cpu.getImageData(0,0,img.width,img.height).data;wake()
 })
 const tile=k=>4*((k%18)*160+Math.floor(k/18)*110*2880)
 const trace=[[4.22,.10],[4.77,.14],[5.04,.24],[5.25,.34],[5.5,.52],[5.71,.61],[5.94,.74],[6.22,.83],[6.54,.92],[6.81,.97]]
 function follow(z,inv=false){
   let i=inv?1:0,j=1-i;
   for(let a=1;a<trace.length;a++){
    let p=trace[a-1],q=trace[a];if(z<=q[i])return p[j]+(q[j]-p[j])*sat((z-p[i])/(q[i]-p[i]))
   }
   return trace.at(-1)[j]
 }
 function resize(){
  width=innerWidth;height=innerHeight;r=art.getBoundingClientRect();dpr=min(2,devicePixelRatio);
  canvas.width=width*dpr;canvas.height=height*dpr;c.setTransform(dpr,0,0,dpr,0,0)
  seed=141;space=max(10,min(17,r.width/55),sqrt(width*height/9800));pts=[]
  for(let j=0;j<=height/space;j++)for(let i=0;i<=width/space;i++){
   let x=(i+.5)*space,y=(j+.5)*space;
   pts.push({x,y,dx:0,dy:0,u:0,v:0,s:rand()})
  }
  wake()
 }
 function haze(x,y,w,h,ink,alpha){
   if(alpha<.002)return;
   c.save();c.translate(x,y);c.scale(w,h);
   let gradient=c.createRadialGradient(0,0,0,0,0,1);
   gradient.addColorStop(0,ink);gradient.addColorStop(1,'transparent')
   c.globalAlpha=alpha;c.fillStyle=gradient;c.fillRect(-1,-1,2,2);c.restore();
 }
 function paint(now){
  sparks.draw(now)
  let dt=min(1.6,(now-last)/16.667)||1;last=now;c.clearRect(0,0,width,height);
  const t=sceneFrame/24,show=sm(t/.65)*sm((9.48-t)/1.2),dark=root.classList.contains('dark')
  r=art.getBoundingClientRect()
  let sky=pilot(t,box.getBoundingClientRect())
  let power=sm((t-3.93)/.5)*sm((9.26-t)/1.75)
  if(!enabled){live=0;power=0}
  let pull=sm(live/24);live=max(0,live-dt);
  if(!enabled){
    box.style.removeProperty('--heat');renderSky(sky);return
  }
  let a=r.width,b=r.bottom,L=r.left,X=L+.5*a,Y=b-a*.29;
  const hit=follow(t);
  const hot=L+a*hit,jet=sm((t-4.03)/.35)*sm((6.95-t)/.55),hue=dark?'#ff6020':'#f3440c';
  if(t>=1.25&&t<9.5){
   c.save();c.globalAlpha=show;c.drawImage(art,L,r.top,a,r.height);c.restore()
  }
  if(dark)haze(X,Y,a*.74,a*.49,'#315377',show*.22)
  haze(X,b,a*.76,a*.42,hue,power*(dark?.20:.12))
  haze(hot,b-10,a*.31,a*.29,hue,jet*.38)
  haze(ptr.x,ptr.y,151,151,dark?'#81caff':'#669dce',pull*.09)
  let k=min(287,max(0,sceneFrame)),j=Math.floor(k),lo=tile(j),hi=tile(min(287,j+1)),mix=k-j
  let edge=sm((t-4.2)/1.25)*sm((10.65-t)/2.75)
  if(edge&&edgeFog)for(let i=0;i<8;i++){
    let angle=i*tau/8
    haze(width*(.5+.49*cos(angle)),height*(.5+.49*sin(angle)),width*.35,height*.4,i%2?'#ff8521':'#ff4407',edge*(.07+.043*sin(4*t+i*3.1)))
  }
  for(let p of pts){
   if(sparks.active)sparks.push(p,p.x+p.dx,p.y+p.dy)
   let {x,y}=p,m=ptr.x-x,n=ptr.y-y,dd=m*m+n*n;
   let force=pull/(1+dd/4096)**1.5,curl=0;
   let damp=.675**dt;
   p.u=(p.u+(m*force*.276-n*curl-p.dx)*dt*.052)*damp;p.v=(p.v+(n*force*.276+m*curl-p.dy)*dt*.052)*damp
   p.dx+=p.u*dt;p.dy+=p.v*dt
   let dx=(x-X)/a,dy=(y-b)/a,fx=0,fy=0,heat=0
   let ix=Math.floor(80+88*dx),iy=Math.floor(30-88*dy);
   if(atlas&&ix>=0&&ix<160&&iy>=0&&iy<110){
     let n=4*(iy*2880+ix)
     fx=((1-mix)*atlas[lo+n]+mix*atlas[hi+n]-128)*.857
     fy=((1-mix)*atlas[lo+n+1]+mix*atlas[hi+n+1]-128)*.857
     heat=((1-mix)*atlas[lo+n+2]+mix*atlas[hi+n+2])/255
   }
   if(sky&&t>=8&&t<21.8){
    for(let i=0;i<40;i+=8){
      const z=sky.frames[i+2],dx=(x-sky.frames[i])/z,dy=(y-sky.frames[i+1])/z-i*.011
      const f=exp(-dx*dx*14-dy*dy*29-i*.065)
      fx+=f*(sky.motion[i]*.31+sky.frames[i+3]*sky.motion[i+2]*z*.021)*880/a
      fy-=f*(sky.motion[i+1]*.25+sky.frames[i+3]*z*.042)*880/a
    }
   }
   let gust=sat(sqrt(fx*fx+fy*fy)/55),rim=edge*sm(1-min(x/width,1-x/width,y/height,1-y/height)*4)*(.74+.22*sin(9*dx-3*t+cos(12*dy+t)))
   let kick=sm((.23+dy)*6)*sm(-dy*28)*sm((.55-abs(dx))*5)*sm(max(-fy,abs(fx))/43)
   gust=max(gust,kick*.8)
   fx+=kick*Math.tanh(dx*9)*14*p.s
   let px=x+p.dx+(fx+heat*12*sin(24*dy+t*7))*a/880
   let py=y+p.dy-(fy+rim*(12+8*cos(dx*30+t*6)))*a/880
   c.globalAlpha=sat(.13+.18*p.s+.37*gust+.37*heat+.58*rim+force*.86)
   c.fillStyle=force>.07?(dark?'#b9edff':'#135676'):heat>.22||rim>.14?(!dark?'#e83804':p.s+rim>.95?'#ffd473':'#fb7224'):(dark?'#a0bccf':'#344357')
   c.beginPath();c.arc(px,py,(.65+p.s*.47+force*.9+.54*gust+kick*p.s*1.2+.73*rim)*min(1.24,space/13),0,tau);c.fill()
  }
  c.save();c.lineCap='round'
  if(t>1.69&&t<10.93){
   const tick=sceneFrame-24,first=Math.floor(tick),sub=tick-first
   for(let id=0;id<1536;id++){
    const lo=6144*first+id*4,hi=lo+6144
    if(!spray[lo+2]&&!spray[hi+2])continue
    let src=spray[lo+2]?lo:hi,dst=spray[hi+2]?hi:lo
    let value=i=>spray[src+i]*(1-sub)+spray[dst+i]*sub
    let xx=X+(value(0)-32768)*a/14080,yy=b-(value(1)-32768)*a/14080
    let rr=value(3)*a/225280
    let strength=(spray[lo+2]*(1-sub)+spray[hi+2]*sub)/65535
    let e=(bounce[lo+3]*(1-sub)+bounce[hi+3]*sub)/255
    if(id<248){if(!dark){haze(xx,yy,rr*1.22,rr*.94,'#ff8858',strength*.10);continue}haze(xx,yy,rr*1.22,rr*.94,e>.54?'#ffb973':e>.19?'#b77d54':id<112&&dark?'#8faece':'#425166',strength*.58);continue}
    c.globalAlpha=strength*(.84-.56*sm((rr-2)/8))
    c.strokeStyle=!dark&&power>.02?'#ed3806':id>=1344?'#ffa744':e>.72?'#ffd39b':e>.29?'#c98347':dark?'#c0def3':'#294760';c.lineWidth=max(.65,rr*1.3)
    c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+(spray[dst]-spray[src])*a/95000,yy-.22-(spray[dst+1]-spray[src+1])*a/95000);c.stroke()
   }
  }
  let f=Math.round(sceneFrame*2)-192
  if(power&&f>=0&&f<335)for(let n=3072*f;n<3072*(f+1);n+=4){
    if(!ash[n+2])continue
    let x=X+(ash[n]-32768)*a/14080,y=b-(ash[n+1]-32768)*a/14080
    let step=ash[n+3074]?a/21600:0
    c.globalAlpha=ash[n+2]/78000;c.lineWidth=.74+ash[n+3]/49000
    c.strokeStyle=ash[n+2]>39000?'#ffd581':'#ff8e22'
    c.beginPath();c.moveTo(x,y);c.lineTo(x+(ash[n+3072]-ash[n])*step,y-(ash[n+3073]-ash[n+1])*step-.6);c.stroke()
  }
  c.restore();c.globalAlpha=1
  if(dark&&show>.001&&power&&art.width){
   c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.32*power;c.filter='blur(17px) saturate(180%)';c.drawImage(art,L,r.top,a,r.height);c.restore()
  }
  renderSky(sky)
 }
 function step(ts){
  raf=0
  if(window.wallRest)return
  if(ts-last<32&&!sparks.active){wake();return}
  paint(ts)
  if(live>0||sparks.active)wake()
 }
 function wake(){if(!raf&&!window.wallRest)raf=requestAnimationFrame(step)}
 function move(e){if(red.matches||!enabled||e.target.closest?.('.player,.composer'))return;ptr.x=e.clientX;ptr.y=e.clientY;live=85;wake()}
 addEventListener('pointermove',move,{passive:true});
 addEventListener('resize',resize);addEventListener('scroll',resize);new ResizeObserver(resize).observe(art);resize();
 return {impulse:wake,time(n){sceneFrame=n;wake()},frame(f){sceneFrame=f;wake()},paint,move,toggle(){enabled=!enabled;wake();return enabled}}
}
