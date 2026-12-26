// 24 fps takeoff plates and 48 fps flight and idle animations.
(() => {
  const W=400,H=275,count=576,reduced=matchMedia('(prefers-reduced-motion: reduce)')
  window.createDragon=async function(canvas,options={}){
    const ctx=canvas.getContext('2d',{willReadFrequently:true});

    const signal=new AbortController();
    const on=(target,name,fn)=>target?.addEventListener(name,fn,{signal:signal.signal});
    const end=count-1;
    let frame=end,playing=false,loop=!!options.loop,speed=1;
    let pos=0,stamp=0,request=0,pitch=0,ink,disposed=false;
    let idle=null,delay,allowed=options.idle!==false,waiting=true;
    const report=()=>options.change?.({frame,playing,loop,speed,state:idle?.state||'main'});
    const plates=Array.from({length:15},(_,i)=>'plates/'+i+'.webp'),fpsFilm=24
 const warm=new Map()
 let ticket=-1;
 function warmPlate(i){
   if(i<1||i>=plates.length||warm.has(i))return
   const slot={img:null,ready:false}
   warm.set(i,slot)
   slot.promise=fetch(plates[i]).then(res=>res.blob()).then(blob=>createImageBitmap(blob)).then(img=>{
    if(warm.get(i)!==slot){img.close();return}
    slot.img=img
    slot.ready=true
    if(ticket>=50&&ticket<383&&(Math.floor(ticket*fpsFilm/40)>>4)===i){showPlate(ticket);field.frame(frame)}
   }).catch(()=>{if(warm.get(i)===slot)warm.delete(i)})
 }
 function showPlate(index){
   ticket=index
   if(index<50||index>=383){
    ctx.clearRect(0,0,canvas.width,canvas.height)
    for(const k of warm.keys())if(k>1){warm.get(k).img?.close();warm.delete(k)}
    return
   }
   const n=Math.min(230-1,Math.floor(index*fpsFilm/40)), i=n>>4
   {
    warmPlate(i);warmPlate(i+1);warmPlate(i+2)
    for(const k of warm.keys())if(k>1&&(k<i||k>i+2)){warm.get(k).img?.close();warm.delete(k)}
    if(!warm.get(i)?.ready)return
   }
   const picture=warm.get(i).img
   ctx.clearRect(0,0,canvas.width,canvas.height)
   let w=picture.width/4,h=picture.height/4
   ctx.drawImage(picture,w*(n%4),h*((n%16)>>2),w,h,0,0,canvas.width,canvas.height)
 }
 // Page 1 alone holds the first visible takeoff pose. Warm the following
 // page during the ready / wake transition, not for the whole session.
 warmPlate(1)
    function render(){
      if(disposed||!pitch)return;
      const index=Math.min(383,Math.ceil(frame*5/3))
      if(index===383&&ticket===383)return
      showPlate(index)
    }
    function refresh(){
      const width=canvas.getBoundingClientRect().width;
      const unit=Math.max(4,Math.min(6,Math.ceil(width*Math.max(1,devicePixelRatio)/W)));
      const color=getComputedStyle(canvas).color;
      const desired=Math.round(Math.min(2400,width*devicePixelRatio)/2)*2;
      if(pitch===unit&&color===ink&&canvas.width===desired)return;
      pitch=unit;ink=color;
      canvas.width=desired;canvas.height=Math.round(desired*H/W);
      ticket=-1;
      render();
    }
    function stop(){
      cancelAnimationFrame(request);
      playing=false;
      request=stamp=0;
    }

    function arm(){
      clearTimeout(delay);
      if(!allowed||playing||idle||!waiting||reduced.matches||disposed||document.hidden)return
      delay=setTimeout(()=>{if(!playing&&waiting&&!idle)startIdle()},900)
    }
    function seek(n){
      root.dataset.kick='0'
      stop();clearTimeout(delay);idle=null;
      pos=frame=Math.max(0,Math.min(end,Math.floor(n)));
      waiting=frame===end;
      render();report();arm();
    }
    // The ends of each clip share either a planted sitting pose or a sleeping pose.
    // Keep whole breath cycles, varying both count and tempo instead of cutting them short.
    const pick=(a,b)=>a+Math.floor(Math.random()*(b-a+1))
    const clips={roar:[62,4],perch:[52,2],watch:[48,4],pace:[24,10],doze:[34,2],sleep:[36,4],stretch:[43,5],wake:[40,38/48],ready:[42.458333333333336,13/24]}
    let previous='',awakeActions=0,lastSleep=0
    function enter(state,carry=0){
      if(state==='ready'||state==='wake')warmPlate(2)
      const [start,period]=clips[state]
      let count=1,rate=1
      if(state==='perch'){
        count=pick(1,previous==='stretch'?4:3)
        rate=.91+.16*Math.random()
      }else if(state==='sleep'){
        count=pick(2,9)
        if(lastSleep===count)count=count===9?8:count+1
        lastSleep=count
        rate=.94+.12*Math.random()
      }else if(state==='pace')rate=.92+.16*Math.random()
      else if(state==='stretch')rate=.94+.1*Math.random()
      const cycles=[]
      if(state==='sleep'){
        const first=Math.random()<.5?54:58
        cycles.push(first)
        for(let k=1;k<count;k++){
          const last=cycles[k-1],other=last===54?58:54
          cycles.push(last===36?(Math.random()<.5?54:58):(Math.random()<.48?36:other))
        }
      }
      idle={state,start,period,rate,duration:period*count/rate,time:carry,cycles}
      report()
    }
    function startIdle(){
      clearTimeout(delay);stop();root.dataset.kick='0'
      frame=pos=end;waiting=true;previous='';awakeActions=0
      render();enter('perch');refreshTime()
      if(!reduced.matches)request=requestAnimationFrame(tick)
    }
    function refreshTime(){
      if(!idle){field.time(pos);return}
      const elapsed=(idle.time*idle.rate)%idle.period
      const clip=idle.cycles[Math.floor(idle.time*idle.rate/idle.period)]??idle.start
      field.time((clip+elapsed)*24)
    }
    function decide(){
      if(awakeActions>=2)return 'doze'
      const u=Math.random()
      if(previous==='pace')return u<.42?'doze':u<.75?'roar':'watch'
      if(previous==='roar')return u<.64?'doze':'pace'
      if(previous==='watch')return u<.42?'doze':u<.62?'roar':'pace'
      if(previous==='stretch')return u<.45?'pace':u<.67?'watch':u<.91?'roar':'doze'
      return u<.36?'doze':u<.66?'pace':u<.85?'watch':'roar'
    }
    function advanceIdle(dt){
      idle.time+=dt/48
      if(idle.time>=idle.duration){
        const {state,duration,time}=idle,carry=time-duration
        if(state==='wake'||state==='ready'){
          idle=null;pos=30+carry*24;frame=Math.floor(pos);root.dataset.kick='0'
          playing=true;waiting=false;render();report();refreshTime();return
        }
        if(state==='perch')enter(decide(),carry)
        else if(state==='doze')enter('sleep',carry)
        else if(state==='sleep')enter('stretch',carry)
        else {
          previous=state
          awakeActions=state==='stretch'?0:awakeActions+1
          enter('perch',carry)
        }
      }
      refreshTime()
    }
    function wakeDragon(){
      if(!idle||!['sleep','perch'].includes(idle.state))return
      const sleep=idle.state==='sleep'
      clearTimeout(delay);stop();waiting=false
      const phase=(idle.time*idle.rate)%idle.period
      if(sleep){
        const cycle=idle.cycles[Math.floor(idle.time*idle.rate/idle.period)]??idle.start
        const variant=cycle===54&&phase>=.81&&phase<1.48?1:cycle===58&&phase>=1.42&&phase<2.16?2:0
        enter('wake')
        idle.start+=variant*38/48
      }else{
        // Use the head angle already on screen. Never rewind to frame 6.
        enter('ready',Math.round(3*(1-Math.cos(Math.PI*phase)))/48)
      }
      refreshTime()
      request=requestAnimationFrame(tick)
    }
    function tick(now){
      if(disposed||(!playing&&!idle))return;
      if(window.wallRest){stamp=0;request=0;return}
        const dt=stamp?Math.min(100,now-stamp)*speed*(idle?48:24)/1000:0;
      stamp=now;
      if(idle)advanceIdle(dt);
      else{
        pos+=dt;
        if(pos>=count){
          if(!loop){seek(end);if(allowed&&!reduced.matches)startIdle();return}
          pos=17+pos-count;
        }
        const next=Math.floor(pos);
        if(next!==frame){frame=next;render();report()}
        field.time?.(pos)
      }
      request=requestAnimationFrame(tick);
    }
    function play(restart=false){
      if(idle&&['perch','sleep'].includes(idle.state)){wakeDragon();return}
      if(restart||frame===end)root.dataset.kick='0'
      stop();clearTimeout(delay);idle=null;waiting=false;
      if(restart||frame===end){frame=pos=17;render()}
      playing=true;report();
      request=requestAnimationFrame(tick);
    }
    function rest(){if(idle&&!reduced.matches)return;seek(end)}
    on(window,'ember-options',()=>{
      if(window.wallRest){cancelAnimationFrame(request);request=stamp=0}
      else if(!request&&(playing||idle)&&!disposed&&!reduced.matches)request=requestAnimationFrame(tick)
    })

    on(document,'visibilitychange',()=>{stamp=0;arm()});
    for(const name of ['pointermove','pointerdown','keydown','wheel'])on(document,name,arm);
    on(reduced,'change',()=>{if(reduced.matches)rest();else arm()});
    const ro=new ResizeObserver(refresh);
    ro.observe(canvas);
    on(window,'resize',refresh);
    refresh();
    if(options.autoplay!==false&&!reduced.matches)play(true);
    else if(allowed&&!reduced.matches)startIdle();else {report();arm()}
    return {
      wakeDragon,replay:()=>play(true),seek,refresh,refreshTime,
      setSpeed(n){if(n>0&&Number.isFinite(n))speed=n;report();refreshTime()},
      setLoop(flag){loop=!!flag;report();refreshTime()},
      destroy(){disposed=true;clearTimeout(delay);stop();signal.abort();ro.disconnect();canvas.width=canvas.width}
    };
  };
})();
