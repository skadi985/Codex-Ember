const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const dir=path.resolve(process.argv[2]||'dist/scene'), dest=process.argv[3]
async function test(){
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist']})
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  const errors=[],files=new Set()
  page.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message.slice(0,180))})
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))})
  await page.route('**/*',r=>{
   let u=new URL(r.request().url()), f=path.resolve(dir,'.'+u.pathname)
   if(u.hostname!=='ember.invalid'||!f.startsWith(dir+path.sep)||!fs.existsSync(f))return r.abort()
   files.add(f)
   return r.fulfill({path:f})
  })
  await page.addInitScript(()=>{
   const listeners=[]
   window.messages=[]
   Object.defineProperty(window.chrome,'webview',{value:{addEventListener:(_,f)=>listeners.push(f),postMessage:m=>messages.push(m)}})
   window.send=data=>listeners.forEach(cb=>cb({data}))
   const proto=WebGL2RenderingContext.prototype
   window.stats={frames:0,shadows:0}
   for(const name of ['drawArrays','texImage2D']){
    const orig=proto[name]
    proto[name]=function(...args){
     if(name==='drawArrays'&&args[0]===this.TRIANGLES)stats.frames++
     if(name==='texImage2D'&&args[3]===6784)stats.shadows+=args[3]*args[4]
     return orig.apply(this,args)
    }
   }
  })
  await page.goto('https://ember.invalid/cinema.html?clean&wall&still')
  await page.waitForFunction(()=>messages.length>0,null,{timeout:12000})
  await page.evaluate(()=>{
   if(!messages.includes('ready'))throw Error('failed to start')
   send({type:'layout',x:370,y:745,w:860,h:132,chat:false,dark:true,revision:1,viewportW:1600,viewportH:900})
   send({type:'active',active:true})
   anim.seek(575)
   window.pose=async (t,state)=>{
    root.dataset.state=state
    if(t>7.45)await skyReadyAt(t)
    field.time(t*24)
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   }
  })
  let summary={}
  for(const [state,t] of [['perch',52],['sleep',54],['pace',24]]){
   const run=await page.evaluate(async ([state,t])=>{
    await pose(t,state)
    await new Promise(r=>setTimeout(r,200))
    const n=stats.frames
    const start=performance.now()
    await new Promise(resolve=>{
     function next(now){
      field.time((t+(now-start)/1000%1.9)*24)
      if(now-start<3000)requestAnimationFrame(next)
      else resolve()
     }
     requestAnimationFrame(next)
    })
    return {draws:stats.frames-n,ms:Math.round(performance.now()-start),shadowBytes:stats.shadows}
   },[state,t])
   summary[state]=run
   assert.ok(run.draws>10)
  }
  console.log(JSON.stringify(summary))
  await page.evaluate(async ()=>{
   send({type:'active',active:false})
   await new Promise(r=>setTimeout(r,100))
   if(!window.wallRest)throw Error('pause')
   send({type:'active',active:true})
   send({type:'theme',dark:false})
   if(window.prepareLight)await prepareLight()
   await pose(54.4,'sleep')
   if(root.classList.contains('dark'))throw Error('light palette')
  })
  async function snap(name,dark=false){
   if(!dest)return
   await page.evaluate(dark=>document.body.style.setProperty('background',dark?'#181818':'#fff','important'),dark)
   await page.screenshot({path:path.join(dest,name+'.png')})
  }
  await snap('sleep')
  await page.evaluate(async ()=>{
   send({type:'theme',dark:true})
   await pose(53,'perch')
   if(!root.classList.contains('dark'))throw Error('dark palette')
   send({type:'tap',x:160,y:260})
   if(!sparks.active)throw Error('no sparks')
  })
  await page.waitForTimeout(140)
  await snap('perch',true)
  await page.evaluate(async()=>{
   send({type:'options',wallpaper:false,clicks:true,edgeFog:false})
   send({type:'tap',x:160,y:260})
   if(!window.wallRest||!sparks.active)throw Error('solo tap')
   send({type:'options',wallpaper:true,clicks:false,edgeFog:true})
   send({type:'tap',x:160,y:260})
   if(window.wallRest||sparks.active)throw Error('disabled tap')
   send({type:'preview'})
  })
  await page.waitForTimeout(5400)
  await snap('fire',true)
  await page.waitForTimeout(3000)
  await page.evaluate(()=>{
   const gl=$('field').getContext('webgl2')
   if(!gl||gl.getError())throw Error('WebGL error')
  })
  assert.ok([...files].some(f=>f.includes('8.webp')))
  assert.deepEqual(errors,[])
  console.log('PASS',files.size,'resources')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
