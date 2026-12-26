using System;
using System.Runtime.InteropServices;

// Sample a visible sliver of the title bar. Electron's own DC can return
// CLR_INVALID on a compositor surface. Never treat that sentinel as a colour.
internal sealed class ThemeProbe {
 [StructLayout(LayoutKind.Sequential)] struct Pt {public int X,Y;}
 [DllImport("user32")] static extern IntPtr WindowFromPoint(Pt p);
 [DllImport("user32")] static extern IntPtr GetAncestor(IntPtr h,uint mode);
 [DllImport("user32")] static extern uint GetDpiForWindow(IntPtr h);
 [DllImport("user32")] static extern IntPtr GetDC(IntPtr h);
 [DllImport("user32")] static extern int ReleaseDC(IntPtr h,IntPtr dc);
 [DllImport("gdi32")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
 [DllImport("gdi32")] static extern IntPtr CreateCompatibleBitmap(IntPtr dc,int w,int h);
 [DllImport("gdi32")] static extern IntPtr SelectObject(IntPtr dc,IntPtr handle);
 [DllImport("gdi32")] static extern bool DeleteObject(IntPtr handle);
 [DllImport("gdi32")] static extern bool DeleteDC(IntPtr dc);
 [DllImport("gdi32")] static extern bool BitBlt(IntPtr dc,int x,int y,int w,int h,IntPtr src,int sx,int sy,uint op);
 [DllImport("gdi32")] static extern uint GetPixel(IntPtr dc,int x,int y);
 internal static bool? Classify(ReadOnlySpan<uint> values){
  int light=0,dark=0;
  foreach(uint c in values){
   if(c==0xffffffff)continue;
   int r=(int)(c&255),g=(int)((c>>8)&255),b=(int)((c>>16)&255);
   // Selection highlights and coloured window accents are not a theme.
   if(Math.Max(r,Math.Max(g,b))-Math.Min(r,Math.Min(g,b))>55)continue;
   int luma=(54*r+183*g+19*b)/256;
   if(luma>=172)light++;
   if(luma<=108)dark++;
  }
  if(light>=5)return false;
  if(dark>=5)return true;
  return null;
 }
 internal static bool? Sample(IntPtr host,int left,int top,int width){
  const int span=73;
  int y=top+(int)(GetDpiForWindow(host)*18/96);
  foreach(int fraction in new[]{49,35,63,24,74,16,86}){
   int x=left+width*fraction/100-span/2;
   if(x<left||x+span>left+width)continue;
   bool exposed=true;
   for(int i=0;i<span;i+=12)
    if(GetAncestor(WindowFromPoint(new Pt{X=x+i,Y=y}),2)!=host){exposed=false;break;}
   if(!exposed)continue;
   IntPtr screen=GetDC(IntPtr.Zero);
   if(screen==IntPtr.Zero)return null;
   IntPtr local=CreateCompatibleDC(screen),bmp=CreateCompatibleBitmap(screen,span,1),old=IntPtr.Zero;
   try{
    if(local==IntPtr.Zero||bmp==IntPtr.Zero)return null;
    old=SelectObject(local,bmp);
    if(!BitBlt(local,0,0,span,1,screen,x,y,0x00CC0020))return null;
    var values=new uint[7];
    for(int i=0;i<7;i++){
     if(GetAncestor(WindowFromPoint(new Pt{X=x+i*12,Y=y}),2)!=host)return null;
     values[i]=GetPixel(local,i*12,0);
    }
    return Classify(values);
   }finally{
    if(old!=IntPtr.Zero)SelectObject(local,old);
    if(bmp!=IntPtr.Zero)DeleteObject(bmp);
    if(local!=IntPtr.Zero)DeleteDC(local);
    ReleaseDC(IntPtr.Zero,screen);
   }
  }
  return null;
 }
 internal bool Known{get;private set;}
 internal bool Dark{get;private set;}=true;
 // Retain the confirmed palette while the compositor restores the window.
 // Samples are stamped before leaving the UI thread, so a late result from
 // a previous visibility period cannot count as confirmation.
 internal int Revision{get;private set;}
 bool hidden;
 long resumeAt;
 long? pendingSince;
 internal bool Pending=>pendingSince.HasValue;
 internal bool CanSample(long now)=>!hidden&&now>=resumeAt;
 internal void Suspend(){
  if(hidden)return;
  Revision++;hidden=true;pendingSince=null;
 }
 internal void Resume(long now){
  if(!hidden)return;
  hidden=false;resumeAt=Known?now+700:now;
 }
 internal bool Observe(bool? sample,int revision,long started){
  if(revision!=Revision||!CanSample(started))return false;
  if(sample==null||(Known&&sample.Value==Dark)){pendingSince=null;return false;}
  if(Known){
   if(!pendingSince.HasValue||started-pendingSince.Value>1100){
    pendingSince=started;return false;
   }
   if(started-pendingSince.Value<300)return false;
  }
  Known=true;pendingSince=null;Dark=sample.Value;return true;
 }
}
