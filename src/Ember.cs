using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Windows;
using System.Text.Json;
using System.Drawing;
using Forms=System.Windows.Forms;
using Microsoft.Web.WebView2.Core;


sealed class Ember : Forms.Form {
 [StructLayout(LayoutKind.Sequential)] struct Pt {public int X,Y;}
 [StructLayout(LayoutKind.Sequential)] struct Box {public int X,Y,R,B;}
 [DllImport("user32")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
 [DllImport("user32")] static extern bool GetClientRect(IntPtr h,out Box r);
 [DllImport("user32")] static extern bool ClientToScreen(IntPtr h,ref Pt p);
 [DllImport("user32")] static extern bool GetCursorPos(out Pt p);
 [DllImport("user32")] static extern short GetAsyncKeyState(int key);
 [DllImport("user32")] static extern IntPtr WindowFromPoint(Pt p);
 [DllImport("user32")] static extern IntPtr GetAncestor(IntPtr h,uint mode);
 [DllImport("user32")] static extern int GetWindowLong(IntPtr h,int n);
 [DllImport("user32")] static extern int SetWindowLong(IntPtr h,int n,int value);
 [DllImport("user32")] static extern bool SetWindowPos(IntPtr h,IntPtr order,int x,int y,int w,int height,uint flags);
 static readonly string dir=AppContext.BaseDirectory;
 static readonly string log=Path.Combine(dir,"运行状态.txt");
 static readonly string html=Path.GetFullPath(Path.Combine(dir,"scene","cinema.html"));
 const string key=@"Local\CodexEmber.v1";
 static EventWaitHandle stop;
 static Mutex instance;
 static EventWaitHandle test=new EventWaitHandle(false,EventResetMode.AutoReset,key+"Probe");
 static bool diagnostic;
 static EventWaitHandle fire=new EventWaitHandle(false,EventResetMode.AutoReset,key+"Fire");
 CoreWebView2CompositionController surface;
 Composition graphics;
 [DllImport("user32")] static extern bool SetLayeredWindowAttributes(IntPtr hwnd,uint rgb,byte alpha,uint flags);
 protected override Forms.CreateParams CreateParams{
  get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80|0x20|0x80000|0x00200000;return p;}
 }
 protected override bool ShowWithoutActivation=>true;
 protected override void WndProc(ref Forms.Message m){
  if(m.Msg==0x84){m.Result=(IntPtr)(-1);return;}
  base.WndProc(ref m);
 }
 protected override void OnPaintBackground(Forms.PaintEventArgs e){}
 protected override void OnPaint(Forms.PaintEventArgs e){}
 readonly Forms.ContextMenuStrip menu=new Forms.ContextMenuStrip();
 SwitchBar bar;
 Forms.ToolStripMenuItem clickItem,wallItem,fogItem;
 bool clicks=true, wallpaper=true,edgeFog=true;
 static readonly string preferences=Path.Combine(dir,"余焰设置.txt");
 void SyncOptions(){
  bar.UpdateState(clicks,wallpaper,edgeFog);
  clickItem.Checked=clicks;wallItem.Checked=wallpaper;fogItem.Checked=edgeFog;
  Send(new{type="options",clicks,wallpaper,edgeFog});
 }
 void ToggleOption(Effect effect){
  if(effect==Effect.Clicks)clicks=!clicks;
  else if(effect==Effect.EdgeFog)edgeFog=!edgeFog;
  else{wallpaper=!wallpaper;generation++;layout="";lastBox=Rect.Empty;nextScan=nextProbe=nextMask=0;seenAt=0;}
  SyncOptions();
  try{File.WriteAllLines(preferences,new[]{clicks?"1":"0",wallpaper?"1":"0",edgeFog?"1":"0"});}
  catch(IOException){Log("未能保存开关状态");}catch(UnauthorizedAccessException){Log("设置文件不可写");}
  if(diagnostic)Log($"点击特效 {clicks} 互动壁纸 {wallpaper} 边缘雾光 {edgeFog}");
 }
 bool waitAgain;
 long lastRecovery;
 Forms.Timer timer;
 IntPtr self,target;
 readonly WindowTrack windows=new WindowTrack(IsCodex);
 long missingAt;
 bool restingAtEdge,suspended;
 int perchX,perchWidth;
 bool ready,active,paused,checking,down,faded=true;

 long nextProbe,moveTime,lastActive,retry;
 int ox,oy,ww,hh,sx,sy;
 string layout="";

 static void Log(string s){
  try{File.AppendAllText(log,DateTime.Now.ToString("HH:mm:ss ")+s+Environment.NewLine);}catch{}
 }
 [STAThread] public static void Main(string[] args){
  diagnostic=Array.IndexOf(args,"--test")>=0;
  stop=new EventWaitHandle(false,EventResetMode.AutoReset,key+"Stop");
  if(Array.IndexOf(args,"--probe")>=0){test.Set();return;}
  if(Array.IndexOf(args,"--stop")>=0){stop.Set();return;}
  instance=new Mutex(true,key,out var ok);
  if(!ok)return;
  try{File.WriteAllText(log,"Codex Ember 1.0 · 余焰"+Environment.NewLine);}
  catch(Exception ex) when(ex is IOException||ex is UnauthorizedAccessException){
   Forms.MessageBox.Show("请将完整压缩包解压到有写入权限的目录。","Codex Ember");return;
  }
  if(!File.Exists(html)||!File.Exists(Path.Combine(dir,"scene","sky","0.webp"))){Forms.MessageBox.Show("请完整解压 ZIP 后再运行 Ember.exe。缺少 scene 目录。","Codex Ember");return;}
  try{
   CoreWebView2Environment.GetAvailableBrowserVersionString();
  }catch(WebView2RuntimeNotFoundException){
   Forms.MessageBox.Show("请安装 Microsoft Edge WebView2 Runtime，再启动余焰。","Codex Ember");return;
  }
  Forms.Application.SetHighDpiMode(Forms.HighDpiMode.PerMonitorV2);
  Forms.Application.ThreadException+=(s,e)=>{Log("运行错误 "+e.Exception.ToString());Forms.Application.Exit();};
  if(Array.IndexOf(args,"--once")<0){
   using var follow=new FollowContext();
   Forms.Application.Run(follow);
  }else Forms.Application.Run(new Ember());
 }
 // Keep one message loop. No WebView or overlay is created in standby.
 sealed class FollowContext:Forms.ApplicationContext {
  readonly Forms.Timer poll=new Forms.Timer{Interval=1200};
  readonly WindowTrack clients=new WindowTrack(IsCodex);
  internal FollowContext(){
   poll.Tick+=Check;poll.Start();Log("自动跟随已开启，等待 Codex 窗口");
  }
  void Check(object sender,EventArgs args){
   if(stop.WaitOne(0)){ExitThread();return;}
   if(clients.Resolve(GetForegroundWindow(),Environment.TickCount64)==IntPtr.Zero)return;
   poll.Stop();
   var overlay=new Ember();
   overlay.FormClosed+=(_,e)=>{
    if(overlay.waitAgain&&e.CloseReason==Forms.CloseReason.UserClosing){
     Log("已释放壁纸，等待下次打开 Codex");poll.Start();
    }else ExitThread();
   };
   overlay.Show();
  }
  protected override void Dispose(bool disposing){
   if(disposing)poll.Dispose();
   base.Dispose(disposing);
  }
 }
 Ember(){
  ShowInTaskbar=false;FormBorderStyle=Forms.FormBorderStyle.None;StartPosition=Forms.FormStartPosition.Manual;
  Text="余焰 · Codex";Bounds=new Rectangle(-11000,-11000,512,400);
  Shown+=Init;FormClosed+=(s,e)=>{ready=false;generation++;timer?.Dispose();bar?.Dispose();menu.Dispose();surface?.Close();graphics?.Dispose();};
 }
 void InitControls(){
  try{
   if(File.Exists(preferences)){
    var saved=File.ReadAllLines(preferences);
    if(saved.Length>=3)edgeFog=saved[2]!="0";
    if(saved.Length>=2){clicks=saved[0]!="0";wallpaper=saved[1]!="0";}
   }
  }catch(IOException){}catch(UnauthorizedAccessException){}
  bar=new SwitchBar(ToggleOption);
  clickItem=(Forms.ToolStripMenuItem)menu.Items.Add("点击特效",null,(s,e)=>ToggleOption(Effect.Clicks));
  fogItem=(Forms.ToolStripMenuItem)menu.Items.Add("边缘雾光",null,(s,e)=>ToggleOption(Effect.EdgeFog));
  wallItem=(Forms.ToolStripMenuItem)menu.Items.Add("互动壁纸",null,(s,e)=>ToggleOption(Effect.Wallpaper));
  SyncOptions();
  menu.Items.Add(new Forms.ToolStripSeparator());
  var toggle=menu.Items.Add("暂停全部");
  toggle.Click+=(s,e)=>{paused=!paused;toggle.Text=paused?"恢复全部":"暂停全部";};
  menu.Items.Add("黑龙起飞",null,(s,e)=>{paused=false;toggle.Text="暂停全部";if(!wallpaper)ToggleOption(Effect.Wallpaper);Send(new{type="preview"});});
  var light=menu.Items.Add("聊天时降低亮度");
  ((Forms.ToolStripMenuItem)light).Checked=true;
  light.Click+=(s,e)=>{faded=!faded;((Forms.ToolStripMenuItem)light).Checked=faded;layout="";};
  menu.Items.Add("退出余焰",null,(s,e)=>Close());
  bar.ContextMenuStrip=menu;
  foreach(Forms.Control chip in bar.Controls)chip.ContextMenuStrip=menu;
 }
 async void Init(object sender,EventArgs e){
  Shown-=Init;InitControls();self=Handle;
  try{
   var storage=Path.Combine(dir,"WebView2Data");
   Environment.SetEnvironmentVariable("WEBVIEW2_DEFAULT_BACKGROUND_COLOR","00000000");
   var env=await CoreWebView2Environment.CreateAsync(null,storage);
   if(!SetLayeredWindowAttributes(self,0,255,2))throw new Exception("透明层初始化失败");
   graphics=new Composition(self);
   surface=await env.CreateCoreWebView2CompositionControllerAsync(self);
   surface.DefaultBackgroundColor=Color.Transparent;
   surface.Bounds=new Rectangle(0,0,512,400);
   surface.RootVisualTarget=graphics.Root;
   graphics.Commit();
   surface.IsVisible=true;
   var core=surface.CoreWebView2;
   core.Settings.AreDevToolsEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;
   core.Settings.AreBrowserAcceleratorKeysEnabled=false;
   core.SetVirtualHostNameToFolderMapping("ember.invalid",Path.GetDirectoryName(html),CoreWebView2HostResourceAccessKind.DenyCors);
   var url="https://ember.invalid/cinema.html?wall&clean"+(diagnostic?"&inspect":"");
   core.NavigationStarting+=(sender,a)=>{if(!string.Equals(Uri.UnescapeDataString(a.Uri),Uri.UnescapeDataString(url),StringComparison.OrdinalIgnoreCase))a.Cancel=true;};
   core.NewWindowRequested+=(s,a)=>a.Handled=true;
   core.NavigationCompleted+=(s,a)=>Log(a.IsSuccess?"页面已加载":"加载失败 "+a.WebErrorStatus);
   core.WebMessageReceived+=(s,a)=>{
    string msg=a.TryGetWebMessageAsString();
    if(msg=="ready"){ready=true;SyncOptions();Send(new{type="theme",dark});Log("画面就绪");}
    if(msg=="context-lost"&&ready){
     long now=Environment.TickCount64;
     if(lastRecovery==0||now-lastRecovery>15000){
      lastRecovery=now;HideLayer();Forget();ready=false;
      core.Reload();Log("重建图形上下文");
     }
    }
    if(msg=="failed"){Log("页面加载失败");BeginInvoke((Action)Close);}
    if(diagnostic&&(msg.StartsWith("pulse ")||msg.StartsWith("anchor ")))Log(msg);
   };
   core.ProcessFailed+=(s,a)=>Log("渲染异常 "+a.ProcessFailedKind);
   core.Navigate(url);
   timer=new Forms.Timer{Interval=12};
   timer.Tick+=(s,e)=>Tick();timer.Start();lastActive=Environment.TickCount64;Log("WebView2 已初始化");
  }catch(Exception ex){Log("初始化失败 "+ex);Close();}
 }
 void Send(object p){
  if(ready&&!IsDisposed)surface.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(p));
 }
 static bool IsCodex(IntPtr h){
  if(h==IntPtr.Zero)return false;
  try{
   GetWindowThreadProcessId(h,out int pid);
   using var p=Process.GetProcessById(pid);
   if(!p.ProcessName.Equals("ChatGPT",StringComparison.OrdinalIgnoreCase)&&!p.ProcessName.Equals("Codex",StringComparison.OrdinalIgnoreCase))return false;
   return (p.MainModule?.FileName??"").Contains(@"\OpenAI.Codex_",StringComparison.OrdinalIgnoreCase);
  }catch{return false;}
 }
 readonly ThemeProbe palette=new ThemeProbe();
 bool readingTheme;
 async void RefreshTheme(IntPtr h,long started){
  int revision=palette.Revision;
  readingTheme=true;
  int left=ox,top=oy,width=ww;
  try{
   var mode=await Task.Run(()=>ThemeProbe.Sample(h,left,top,width));
   if(revision!=palette.Revision||h!=target||left!=ox||top!=oy||width!=ww||!ready||IsIconic(h))return;
   if(Environment.TickCount64-started>500)return;
   if(palette.Observe(mode,revision,started)){
    dark=palette.Dark;
    Send(new{type="theme",dark});
    Log(dark?"深色外观":"浅色外观");
   }
   seenAt=Environment.TickCount64+(palette.Pending?310:520);
  }catch{if(revision==palette.Revision)seenAt=Environment.TickCount64+1000;}
  finally{readingTheme=false;}
 }
 // Geometry, text masks and tree discovery travel independently. A slow UIA
 // walk must never overwrite a newer rectangle from the fast path.
 Anchor anchor;
 bool scanning,maskBusy,valid,dark=true;
 long nextScan,nextMask,fastUntil,seenAt;
 int generation;
 Rect lastBox=Rect.Empty;
 // A page change can temporarily remove the editor. Keep the last position
 // across short transitions and use the bottom of the window on other pages.
 void LostEditor(){
  anchor=null;nextProbe=nextMask=nextScan=0;generation++;
  if(missingAt==0)missingAt=Environment.TickCount64;
 }
 void Edge(){
  if(restingAtEdge&&valid&&layout!="")return;
  int w=Math.Min(Math.Max(1,ww-24),perchWidth>0?perchWidth:920);
  int x=Math.Clamp(perchWidth>0?perchX:(ww-w)/2,0,ww-w);
  int y=hh-1;
  restingAtEdge=true;valid=true;lastBox=Rect.Empty;
  layout="edge";
  Send(new{type="layout",x,y,w,h=120,chat=faded,dark,revision=++generation,viewportW=ww,viewportH=hh});
  if(diagnostic)Log("窗口底边 "+y);
 }
 void Forget(){
  valid=false;layout="";anchor=null;lastBox=Rect.Empty;nextScan=0;nextMask=0;
  missingAt=0;restingAtEdge=false;perchWidth=0;generation++;if(active)HideLayer();
 }
 async void Discover(IntPtr h){
  scanning=true;int token=generation;
  try{
   var start=Environment.TickCount64;var found=await Task.Run(()=>global::Anchor.Find(h));if(diagnostic)Log($"Find {Environment.TickCount64-start}ms");
   if(token!=generation||target!=h||!ready)return;
   if(found==null){
    if(anchor!=null&&Environment.TickCount64>fastUntil)LostEditor();
    return;
   }
   var current=anchor;
   if(current!=null&&current.Main==found.Main&&current.Side==found.Side&&current.Box.Equals(found.Box))return;
   anchor=found;nextScan=Environment.TickCount64+14000;nextProbe=0;nextMask=0;fastUntil=Environment.TickCount64+430;
  }catch(Exception ex){if(diagnostic)Log("discovery "+ex.GetType().Name);}
  finally{scanning=false;}
 }
 async void Mask(Anchor node,Rect b,int revision){
  maskBusy=true;int left=ox,top=oy;
  try{
   var start=Environment.TickCount64;var rows=await Task.Run(()=>node.Rows(b,left,top));if(diagnostic)Log($"Mask {rows.Length} {Environment.TickCount64-start}ms");
   if(valid&&faded&&node==anchor&&revision==generation&&lastBox==b&&left==ox&&top==oy)
    Send(new{type="mask",rows,revision});
  }catch{}finally{maskBusy=false;}
 }
 async void Probe(IntPtr h){
  checking=true;var node=anchor;int token=generation,left=ox,top=oy;
  try{
   Rect b=await Task.Run(()=>node.Read());
   if(h!=target||node!=anchor||token!=generation||!ready||left!=ox||top!=oy)return;
   int x=(int)Math.Round(b.X)-ox,y=(int)Math.Round(b.Y)-oy,w=(int)Math.Round(b.Width),height=(int)Math.Round(b.Height);
   if(b.IsEmpty||x<0||y<5||w<145||x+w>ww+4||y>=hh||y+height>hh+5){
    LostEditor();return;
   }
   long now=Environment.TickCount64;retry=now;
   missingAt=0;restingAtEdge=false;perchX=x;perchWidth=w;
   if(lastBox!=b||!valid||layout==""){
    bool chat=node.Main&&faded;

    string signature=$"{x}/{y}/{w}/{height}/{chat}/{dark}/{ww}/{hh}";
    if(layout!=signature){
     layout=signature;lastBox=b;fastUntil=now+375;nextMask=0;
     Send(new{type="layout",x,y,w,h=height,chat,dark,revision=++generation,viewportW=ww,viewportH=hh});
     if(diagnostic)Log($"定位 {x} {y} {w} {height} {now}");
    }
    valid=true;
   }
   if(now>=nextMask&&faded&&node.Main&&!maskBusy&&now>fastUntil-210){
    nextMask=now+5900;Mask(node,b,generation);
   }
  }catch(Exception ex){if(node==anchor&&token==generation)LostEditor();if(diagnostic)Log("read "+ex.GetType().Name);}
  finally{checking=false;}
 }
 void HideLayer(bool keepBar=false){
  if(!ready)return;
  if(!keepBar&&bar.Visible){menu.Close();bar.Hide();}
  palette.Suspend();
  if(suspended)return;
  suspended=true;active=false;surface.IsVisible=false;
  SetWindowPos(self,IntPtr.Zero,-11000,-11000,0,0,0x15);
  if(diagnostic)Log("已暂停绘制");
  Send(new{type="active",active=false});
 }
 void Tick(){
  if(stop.WaitOne(0)){Close();return;}
  long now=Environment.TickCount64;
  var fg=GetForegroundWindow();
  var h=windows.Resolve(fg,now);
  if(!ready||h==IntPtr.Zero||paused){
   seenAt=0;
   if(timer.Interval!=145)timer.Interval=145;
   // Keep the resume command reachable even when all rendering is paused.
   if(ready){
    Pt origin=default;
    Box bounds=default;
    bool showBar=paused&&h!=IntPtr.Zero&&GetClientRect(h,out bounds)&&bounds.R>0&&bounds.B>0&&ClientToScreen(h,ref origin);
    HideLayer(showBar);
    if(showBar)bar.Attach(h,h,origin.X,origin.Y,bounds.R,dark);
   }
   if(ready&&valid){valid=false;layout="";nextProbe=nextScan=0;generation++;}down=true;
   if(now-lastActive>6000){
    lastActive=now;
    // Minimized windows retain the current palette. Explicit exit never restarts.
    if(h==IntPtr.Zero&&!IsCodex(target)){waitAgain=true;Close();}
   }
   return;
  }
  int interval=(fg!=h||(!clicks&&!wallpaper))?55:12;
  if(timer.Interval!=interval)timer.Interval=interval;
  lastActive=now;
  if(target!=h){seenAt=0;target=h;Forget();nextProbe=0;}
  Pt pos=default;
  if(!GetClientRect(h,out var size)||size.R<1||size.B<1||!ClientToScreen(h,ref pos)){HideLayer();return;}
  if(ww!=size.R||hh!=size.B){ww=size.R;hh=size.B;valid=false;nextProbe=nextScan=0;fastUntil=now+450;generation++;}
  bool moved=pos.X!=ox||pos.Y!=oy;ox=pos.X;oy=pos.Y;
  if(moved){nextProbe=0;fastUntil=now+220;}
  palette.Resume(now);
  if((clicks||wallpaper)&&now>=seenAt&&!readingTheme&&palette.CanSample(now))RefreshTheme(h,now);
  if(missingAt==0&&!valid)missingAt=now;
  if(!wallpaper){
   if(!valid)Edge();
  }else{
  if(!scanning&&now>=nextScan){nextScan=now+(anchor==null?(now-missingAt<1100?145:750):14000);Discover(h);}
  if(anchor!=null&&!checking&&now>=nextProbe){
   nextProbe=now+(now<fastUntil?16:fg==h?105:245);Probe(h);
  }
  if(!valid||layout==""||anchor==null||now-retry>600){
   if(missingAt==0)missingAt=now;
   if(now-missingAt>=(active?420:145))Edge();
  }
  }
  if(!valid&&!active)return;
  bool placing=!active||moved||ww!=sx||hh!=sy;
  if(placing){
   if(ww!=sx||hh!=sy){
    surface.Bounds=new Rectangle(0,0,ww,hh);graphics.Commit();
   }
   sx=ww;sy=hh;
   WindowTrack.Align(self,h,ox,oy,ww,hh,true);
   surface.NotifyParentWindowPositionChanged();
   if(!active){suspended=false;if(diagnostic)Log("恢复绘制");surface.IsVisible=true;Send(new{type="active",active=true});active=true;down=true;if(!reported){Log("已连接 Codex 窗口");reported=true;}}
  }
  if(!placing)WindowTrack.Align(self,h,ox,oy,ww,hh,false);
  bar.Attach(h,self,ox,oy,ww,dark);
  if(diagnostic&&fire.WaitOne(0)){Send(new{type="preview"});Log("触发喷火");}
  if(diagnostic&&test.WaitOne(0)&&clicks){
    Send(new{type="tap",x=ww/2,y=hh/2});Log("图层测试");
   }
  if(fg!=h||(!clicks&&!wallpaper)){down=false;return;}
  if(!GetCursorPos(out var c))return;
  bool press=GetAsyncKeyState(1)<0;
  if(!press&&!ArrowClick.Now()){blockedAt=now;blockedX=c.X;blockedY=c.Y;}
  if((press!=down||c.X!=prevX||c.Y!=prevY)&&c.X>=ox&&c.Y>=oy&&c.X<ox+ww&&c.Y<oy+hh&&GetAncestor(WindowFromPoint(c),2)==target){
   if(press&&!down){
    // Filter at the rising edge only. Reject unknown, hidden and non-arrow
    // cursors, including the cursor seen just before an action changed the UI.
    bool arrow=ArrowClick.Now()&&(now-blockedAt>42||Math.Abs(c.X-blockedX)+Math.Abs(c.Y-blockedY)>4);
    if(arrow)Send(new{type="tap",x=c.X-ox,y=c.Y-oy});
    if(diagnostic)Log(arrow?"箭头":"非箭头");
    fastUntil=now+640;nextProbe=0;
    if(anchor==null||anchor.Side)nextScan=now+130;
    nextMask=Math.Min(nextMask,now+550);
   }
   if(press)fastUntil=Math.Max(fastUntil,now+375);
   if(wallpaper&&now-moveTime>32&&(prevX!=c.X||prevY!=c.Y)){
    Send(new{type="move",x=c.X-ox,y=c.Y-oy});moveTime=now;prevX=c.X;prevY=c.Y;
   }
  }
  down=press;
 }
 long blockedAt;int blockedX,blockedY;
 int prevX,prevY; bool reported;
}
