using System;
using System.Runtime.InteropServices;

// Off-screen Win32 windows. Only the foreground handle is supplied by the
// fixture. The window stack, visibility and minimize state come from Windows.
internal static class WindowTests {
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
 struct Class {
  public uint style; public IntPtr proc; public int clsExtra,winExtra;
  public IntPtr instance,icon,cursor,brush,menu;
  public string name;
 }
 [DllImport("kernel32",CharSet=CharSet.Unicode)]static extern IntPtr GetModuleHandle(string module);
 [DllImport("kernel32")]static extern IntPtr GetProcAddress(IntPtr module,string name);
 [DllImport("user32",CharSet=CharSet.Unicode,SetLastError=true)]static extern ushort RegisterClass(ref Class cls);
 [DllImport("user32",CharSet=CharSet.Unicode)]static extern IntPtr CreateWindowEx(uint ex,string cls,string title,uint style,int x,int y,int w,int h,IntPtr parent,IntPtr menu,IntPtr module,IntPtr data);
 [DllImport("user32")]static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
 [DllImport("user32")]static extern bool ShowWindow(IntPtr h,int cmd);
 [DllImport("user32")]static extern IntPtr GetWindow(IntPtr h,uint cmd);
 [DllImport("user32")]static extern bool DestroyWindow(IntPtr h);
 [DllImport("user32")]static extern int GetWindowLong(IntPtr h,int n);
 [DllImport("user32",EntryPoint="LoadCursorW")] static extern IntPtr LoadCursor(IntPtr module,IntPtr id);
 public static void Run(){
  foreach(int id in new[]{32512,32513,32514,32515,32516,32642,32643,32644,32645,32646,32648,32649,32650}){
   IntPtr handle=LoadCursor(IntPtr.Zero,id);
   if(handle==IntPtr.Zero||ArrowClick.Allowed(handle,1)!=(id==32512)||ArrowClick.Allowed(handle,0)||ArrowClick.Allowed(handle,2))throw new Exception("cursor "+id);
  }
  if(ArrowClick.Allowed(IntPtr.Zero,1))throw new Exception("null cursor");
  Console.WriteLine("PASS 13 Windows cursor shapes, hidden, suppressed, missing");
  var module=GetModuleHandle(null);
  var c=new Class{instance=module,name="Chrome_WidgetWin_1",proc=GetProcAddress(GetModuleHandle("user32.dll"),"DefWindowProcW")};
  if(RegisterClass(ref c)==0)throw new System.ComponentModel.Win32Exception();
  IntPtr Open(string cls){
   var h=CreateWindowEx(0x08000000,cls,"",0x80000000,-9900,80,640,480,0,0,module,0);
   if(h==IntPtr.Zero)throw new Exception("create window");
   ShowWindow(h,4);return h;
  }
  var editor=Open(c.name);var layer=Open("STATIC");var other=Open(c.name);
  var track=new WindowTrack(h=>h==editor);
  void Check(bool value,string detail){if(!value)throw new Exception(detail);Console.WriteLine("PASS "+detail);}
  try{
   Check(track.Resolve(other,1000)==editor,"start behind another app");
   Check(track.Resolve(editor,1010)==editor,"active");
   SetWindowPos(editor,IntPtr.Zero,0,0,0,0,0x13);
   WindowTrack.Align(layer,editor,-9900,80,640,480,true);
   Check(GetWindow(editor,3)==layer,"above editor");
   SetWindowPos(other,IntPtr.Zero,0,0,0,0,0x13);
   Check(track.Resolve(other,1020)==editor,"switch app");
   WindowTrack.Align(layer,editor,-9900,80,640,480,false);
   Check(GetWindow(editor,3)==layer&&(GetWindowLong(layer,-20)&8)==0,"not topmost");
   bool covered=false;
   for(var h=layer;h!=IntPtr.Zero;h=GetWindow(h,3))if(h==other){covered=true;break;}
   Check(covered,"other window occludes theme");
   ShowWindow(editor,7);
   Check(track.Resolve(other,1030)==IntPtr.Zero,"minimize while unfocused");
   ShowWindow(editor,4);
   Check(track.Resolve(other,1050)==editor,"restore without focus");
   Check(track.Resolve(IntPtr.Zero,1100)==editor,"no foreground during application switch");
   ShowWindow(editor,0);
   Check(track.Resolve(other,1120)==IntPtr.Zero,"client closed or hidden");
  }finally{DestroyWindow(other);DestroyWindow(layer);DestroyWindow(editor);}
 }
}
