using System;
using System.Threading.Tasks;
using System.Windows;
using System.IO;
using System.Windows.Interop;
using System.Diagnostics;
using Microsoft.Web.WebView2.Wpf;
using Microsoft.Web.WebView2.Core;

class Verify:Window{
 WebView2 view=new WebView2();
 IntPtr hwnd;
 const string html="""
 <!doctype html><style>
 *{box-sizing:border-box}body{background:#171717;margin:0;overflow:hidden}
 .thread-scroll-container{position:fixed;inset:0}
 .contents{position:absolute;background:#333;border-radius:28px;bottom:19px;left:568px;width:920px;height:123px}
 .ProseMirror{position:absolute;bottom:55px;left:15px;right:15px;height:50px}
 .expanded .contents{height:285px}
 .split #main{width:584px;left:19px;bottom:20px}
 #right{display:none}
 .split #right{display:block}
 .split #side{height:123px;bottom:19px;left:969px}
 </style>
 <div id="right" class="thread-scroll-container" role="group" aria-label="Side"><section id="side" role="group" class="contents"><div contenteditable="true" role="textbox" class="ProseMirror ProseMirror-focused"> </div></section></div>
 <div class="thread-scroll-container" role="group" aria-label="Main"><section id="main" role="group" class="contents"><div contenteditable="true" role="textbox" class="ProseMirror"> </div></section></div>
 """;
 [STAThread]public static int Main(){
  var app=new Application();return app.Run(new Verify());
 }
 Verify(){
  WindowStyle=WindowStyle.None;ShowInTaskbar=false;ShowActivated=false;ResizeMode=ResizeMode.NoResize;
  Left=-6000;Top=0;Width=1880;Height=940;Content=view;
  Loaded+=async (_,__)=>{try{await Run();Application.Current.Shutdown(0);}catch(Exception ex){Console.WriteLine(ex);Application.Current.Shutdown(1);}};
 }
 async Task Run(){
  WindowTests.Run();
  const uint w=0xfafafa,b=0x181818,invalid=uint.MaxValue;
  if(ThemeProbe.Classify([w,w,b,w,w,b,w])!=false||ThemeProbe.Classify([b,w,w,b,b,b,b])!=true||
     ThemeProbe.Classify([b,b,b,invalid,invalid,invalid,invalid])!=null||
     ThemeProbe.Classify([b,b,w,b,w,w,w])!=null)throw new Exception("Incorrect sample majority");
  const uint blue=0xad3d00;
  if(ThemeProbe.Classify([blue,blue,blue,blue,blue,b,b])!=null)throw new Exception("colour accent");
  foreach(var original in new[]{true,false}){
   var palette=new ThemeProbe();
   bool Read(bool? mode,long time)=>palette.Observe(mode,palette.Revision,time);
   if(!Read(original,0))throw new Exception("initial mode");
   for(int i=0;i<40;i++){
    long t=2000L*i+100;
    int old=palette.Revision;
    Read(!original,t);
    palette.Suspend();
    if(Read(!original,t+420)||palette.Pending)throw new Exception("while minimized");
    palette.Resume(t+500);
    if(Read(!original,t+510)||Read(!original,t+632)||Read(!original,t+900)||
       palette.CanSample(t+1199)||!palette.CanSample(t+1200)||palette.Pending)
     throw new Exception("restore flash");
    if(palette.Observe(!original,old,t+1200)||palette.Pending)throw new Exception("late sample");
    if(Read(!original,t+1200)||Read(original,t+1510)||palette.Dark!=original)
     throw new Exception("transient opposite frame");
   }
   if(Read(!original,81000)||Read(!original,81120)||Read(null,81200)||Read(!original,81400)||
      !Read(!original,81710)||palette.Dark==original)throw new Exception("real theme change");
   if(Read(original,82000)||Read(original,84000)||!Read(original,84310)||palette.Dark!=original)
    throw new Exception("expired sample");
  }
  Console.WriteLine("PASS 80 minimize/restore cycles, late results, invalid samples and real switches");
  hwnd=new WindowInteropHelper(this).Handle;
  using(var bar=new SwitchBar(_=>{})){
   bar.Attach(hwnd,hwnd,-9000,0,2000,true);
   foreach(var clicks in new[]{false,true}){
    bar.UpdateState(clicks,true,true);
    using var bmp=new System.Drawing.Bitmap(bar.Width,bar.Height);
    bar.DrawToBitmap(bmp,new System.Drawing.Rectangle(0,0,bmp.Width,bmp.Height));
    bmp.Save(Path.Combine(AppContext.BaseDirectory,clicks?"both.png":"one.png"));
    int whites=0,greens=0;
    for(int y=0;y<bmp.Height;y++)for(int x=0;x<bmp.Width/3;x++){
      var col=bmp.GetPixel(x,y);
      if(x<bmp.Width/10&&col.R>225&&col.G>225&&col.B>225)whites++;
      if(col.G>150&&col.R<100&&col.B<140)greens++;
    }
    if(whites<5||clicks!=(greens>10))throw new Exception("switch colour error");
   }
   foreach(bool night in new[]{false,true})foreach(bool small in new[]{true,false})foreach(bool fog in new[]{false,true}){
    bar.Attach(hwnd,hwnd,-9000,0,small?680:2000,night);
    bar.UpdateState(true,true,fog);
    using var bmp=new System.Drawing.Bitmap(bar.Width,bar.Height);
    bar.DrawToBitmap(bmp,new System.Drawing.Rectangle(0,0,bmp.Width,bmp.Height));
    int greens=0;
    for(int y=0;y<bmp.Height;y++)for(int x=2*bmp.Width/3;x<bmp.Width;x++){
     var col=bmp.GetPixel(x,y);if(col.G>150&&col.R<100&&col.B<140)greens++;
    }
    if(fog!=(greens>10))throw new Exception("fog switch error");
    bmp.Save(Path.Combine(AppContext.BaseDirectory,$"bar-{night}-{small}-{fog}.png"));
   }
   Console.WriteLine("PASS switch colours");
  }
  var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(AppContext.BaseDirectory,"TempView"),new CoreWebView2EnvironmentOptions("--force-renderer-accessibility=complete"));
  await view.EnsureCoreWebView2Async(env);
  var ok=new TaskCompletionSource<bool>();
  view.NavigationCompleted+=(_,e)=>ok.TrySetResult(e.IsSuccess);
  view.NavigateToString(html);await ok.Task;await Task.Delay(460);
  Anchor cached=null;
  foreach(string k in new[]{"","expanded","split expanded","split","","split expanded","expanded",""}){
   var info=await view.ExecuteScriptAsync("document.body.className='"+k+"';if(document.body.classList.contains('split'))document.querySelector('#side div').focus();({dpi:devicePixelRatio,x:screenX,y:screenY})");
   var t=Stopwatch.StartNew();
   Rect r=Rect.Empty;
   bool split=k.Contains("split");double dpi=System.Windows.Media.VisualTreeHelper.GetDpi(this).DpiScaleX;
   double width=split?584:920,height=k.Contains("expanded")?285:123,x=split?19:568;
   var pos=view.PointToScreen(new Point(0,0));
   bool Correct(Rect q)=>Math.Abs(q.X-pos.X-x*dpi)<4&&Math.Abs(q.Width-width*dpi)<4&&Math.Abs(q.Height-height*dpi)<4;
   for(int j=0;j<50;j++){
    cached??=await Task.Run(()=>Anchor.Find(hwnd));
    if(cached!=null)r=await Task.Run(()=>cached.Read());
    if(Correct(r))break;
    await Task.Delay(18);
   }
   Console.WriteLine($"Layout '{k}' rect={r} elapsed {t.ElapsedMilliseconds} ms, expected X={pos.X+x*dpi} W={width*dpi} H={height*dpi}");
   if(!Correct(r))throw new Exception("bad live geometry");
   var fresh=await Task.Run(()=>Anchor.Find(hwnd));
   if(fresh==null||!Correct(fresh.Frame))throw new Exception("wrong primary on rediscovery");
   await Task.Delay(90);
  }
  Console.WriteLine("PASS");
 }
}
