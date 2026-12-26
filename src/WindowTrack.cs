using System;
using System.Runtime.InteropServices;
using System.Text;

// Foreground is only a hint for switching between Codex windows. Keep the
// selected top-level window when a different application takes focus.
internal sealed class WindowTrack {
 [DllImport("user32")] static extern IntPtr GetWindow(IntPtr h,uint cmd);
 [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32")] static extern int GetWindowLong(IntPtr h,int n);
 [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
 [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder text,int size);
 [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr h,int attr,out int result,int size);
 delegate bool Callback(IntPtr h,IntPtr data);
 [DllImport("user32")] static extern bool EnumWindows(Callback callback,IntPtr data);
 [DllImport("user32")] static extern bool SetWindowPos(IntPtr h,IntPtr order,int x,int y,int w,int height,uint flags);
 readonly Func<IntPtr,bool> isClient;
 IntPtr selected,previous;
 int pid;
 long findAt,cloakAt;
 bool cloaked;
 internal WindowTrack(Func<IntPtr,bool> isClient){this.isClient=isClient;}
 bool Eligible(IntPtr h){
  if(h==IntPtr.Zero||!IsWindowVisible(h)||IsIconic(h)||GetWindow(h,4)!=IntPtr.Zero||(GetWindowLong(h,-20)&0x80)!=0)return false;
  var text=new StringBuilder(64);GetClassName(h,text,text.Capacity);
  return text.ToString()=="Chrome_WidgetWin_1"&&isClient(h)&&!Cloaked(h);
 }
 static bool Cloaked(IntPtr h)=>DwmGetWindowAttribute(h,14,out int n,4)==0&&n!=0;
 void SelectWindow(IntPtr h,long now){
  selected=h;GetWindowThreadProcessId(h,out pid);cloaked=false;cloakAt=now+180;
 }
 internal IntPtr Resolve(IntPtr fg,long now){
  if(fg!=previous){
   previous=fg;
   if(fg!=selected&&Eligible(fg))SelectWindow(fg,now);
   cloakAt=0;findAt=0;
  }
  if(selected!=IntPtr.Zero){
   if(now>=cloakAt){cloaked=Cloaked(selected);cloakAt=now+180;}
   if(!cloaked&&IsWindowVisible(selected)&&!IsIconic(selected)&&
      GetWindowThreadProcessId(selected,out int owner)!=0&&owner==pid)return selected;
  }
  // Start in the background, or recover after the previous window closes.
  if(now>=findAt){
   findAt=now+850;
   EnumWindows((h,_)=>{if(!Eligible(h))return true;SelectWindow(h,now);return false;},IntPtr.Zero);
   if(selected!=IntPtr.Zero&&IsWindowVisible(selected)&&!IsIconic(selected)&&!cloaked&&
      GetWindowThreadProcessId(selected,out int owner)!=0&&owner==pid)return selected;
  }
  return IntPtr.Zero;
 }
 internal static void Align(IntPtr layer,IntPtr target,int x,int y,int w,int h,bool moved){
  // Insert immediately above the client, below any other application or
  // popup already covering it. Never activate or reorder the client itself.
  IntPtr above=GetWindow(target,3);
  if(above==layer){
   if(moved)SetWindowPos(layer,IntPtr.Zero,x,y,w,h,0x214);
   return;
  }
  if(above!=IntPtr.Zero&&(GetWindowLong(above,-20)&8)!=0)above=IntPtr.Zero;
  SetWindowPos(layer,above,x,y,w,h,moved?0x210u:0x213u);
 }
}
