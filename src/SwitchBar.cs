using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;

internal static class ArrowClick {
 [StructLayout(LayoutKind.Sequential)] struct Info {public int Size,Flags; public IntPtr Cursor; public int X,Y;}
 [DllImport("user32")] static extern bool GetCursorInfo(ref Info data);
 [DllImport("user32",EntryPoint="LoadCursorW")] static extern IntPtr LoadCursor(IntPtr module,IntPtr id);
 internal static bool Allowed(IntPtr cursor,int flags){
  // Match the user's shared Windows arrow, including themed arrows.
  return flags==1&&cursor!=IntPtr.Zero&&cursor==LoadCursor(IntPtr.Zero,32512);
 }
 internal static bool Now(){
  var c=new Info{Size=Marshal.SizeOf<Info>()};
  return GetCursorInfo(ref c)&&Allowed(c.Cursor,c.Flags);
 }
}

internal enum Effect { Clicks, Wallpaper, EdgeFog }

internal sealed class SwitchBar:Form {
 [DllImport("user32")] static extern uint GetDpiForWindow(IntPtr h);
 readonly Chip ripple,wall,fog;
 readonly ToolTip tips=new ToolTip{InitialDelay=420,ReshowDelay=160,ShowAlways=true};
 bool compact;
 int dpi;
 public SwitchBar(Action<Effect> toggle){
  AutoScaleMode=AutoScaleMode.None; FormBorderStyle=FormBorderStyle.None;
  ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;Text="余焰 · 开关";
  Bounds=new Rectangle(-11000,-11000,240,28);
  BackColor=Color.FromArgb(45,45,45);
  ripple=new Chip("点击特效",Effect.Clicks,toggle);
  wall=new Chip("互动壁纸",Effect.Wallpaper,toggle);
  fog=new Chip("边缘雾光",Effect.EdgeFog,toggle);
  Controls.AddRange(new Control[]{ripple,wall,fog});
  Disposed+=(_,_)=>tips.Dispose();
 }
 protected override CreateParams CreateParams{get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80;return p;}}
 protected override bool ShowWithoutActivation=>true;
 protected override void WndProc(ref Message m){
  if(m.Msg==0x21){m.Result=(IntPtr)3;return;}
  base.WndProc(ref m);
 }
 public void UpdateState(bool clicks,bool wallpaper,bool edgeFog){
  ripple.Checked=clicks;wall.Checked=wallpaper;fog.Checked=edgeFog;
  tips.SetToolTip(fog,(edgeFog?"关闭":"开启")+"喷火时屏幕四周的雾光 · 保留粒子变色 · 右键菜单");
  tips.SetToolTip(ripple,(clicks?"关闭":"开启")+"点击特效 · 仅箭头指针 · 右键菜单");
  tips.SetToolTip(wall,(wallpaper?"关闭":"开启")+"互动壁纸 · 黑龙与点阵 · 右键菜单");
 }
 public void Attach(IntPtr host,IntPtr layer,int x,int y,int w,bool dark){
  int d=(int)GetDpiForWindow(host); if(d<48)d=96;
  int Px(double a)=>(int)Math.Round(a*d/96);
  bool small=w<Px(830);
  int width=3*Px(small?56:119),height=Px(26);
  int left=w-Px(157)-width;
  int top=Px(5);
  if(left<Px(301)){left=Math.Max(2,(w-width)/2);top=Px(39);}
  if(dpi!=d||compact!=small||ripple.Dark!=dark){
   dpi=d;compact=small;
   var shade=dark?Color.FromArgb(43,43,45):Color.FromArgb(238,238,240);
   BackColor=shade;
   foreach(var chip in new[]{ripple,wall,fog}){
    chip.Simple=small;chip.Dark=dark;chip.BackColor=shade;
    chip.SetBounds((int)chip.Kind*(width/3),0,width/3,height);
    chip.Invalidate();
   }
   using var path=Round(0,0,width,height,Px(10));
   var old=Region;Region=new Region(path);old?.Dispose();
  }
  if(!Visible)Show();
  bool changed=Left!=x+left||Top!=y+top||Width!=width||Height!=height;
  WindowTrack.Align(Handle,layer,x+left,y+top,width,height,changed);
 }
 static GraphicsPath Round(float x,float y,float w,float h,float r){
  var path=new GraphicsPath();float d=r*2;
  path.AddArc(x,y,d,d,180,90);path.AddArc(x+w-d,y,d,d,270,90);
  path.AddArc(x+w-d,y+h-d,d,d,0,90);path.AddArc(x,y+h-d,d,d,90,90);
  path.CloseFigure();return path;
 }
 sealed class Chip:CheckBox {
  public bool Simple,Dark;
  internal readonly Effect Kind;
  bool hot;
  public Chip(string name,Effect kind,Action<Effect> action){
   Text=AccessibleName=name;Kind=kind;AutoCheck=false;TabStop=false;
   AutoSize=false;Cursor=Cursors.Hand;DoubleBuffered=true;
   SetStyle(ControlStyles.Selectable,false);SetStyle(ControlStyles.UserPaint,true);
   Click+=(_,_)=>action(Kind);
  }
  protected override void OnMouseEnter(EventArgs e){hot=true;Invalidate();base.OnMouseEnter(e);}
  protected override void OnMouseLeave(EventArgs e){hot=false;Invalidate();base.OnMouseLeave(e);}
  protected override void OnPaint(PaintEventArgs e){
   var g=e.Graphics;
   float scale=Height/26f,wide=Width/scale;
   var text=Dark?Color.FromArgb(237,237,240):Color.FromArgb(40,40,43);
   var dim=Dark?Color.FromArgb(166,166,171):Color.FromArgb(91,91,99);
   g.Clear(hot?(Dark?Color.FromArgb(60,60,62):Color.FromArgb(220,220,223)):BackColor);
   g.SmoothingMode=SmoothingMode.AntiAlias;g.ScaleTransform(scale,scale);
   if(!Dark){using var fill=new SolidBrush(Color.FromArgb(86,90,96));g.FillEllipse(fill,3.2f,3.1f,19.8f,19.8f);}
   using var pen=new Pen(Color.White,1.45f){StartCap=LineCap.Round,EndCap=LineCap.Round,LineJoin=LineJoin.Round};
   if(Kind==Effect.Clicks){
    g.DrawLines(pen,new PointF[]{new(11,10),new(13.8f,20),new(16.1f,16),new(20.3f,14.5f),new(11,10)});
    g.DrawLine(pen,9,8,7.5f,6.5f);g.DrawLine(pen,12.5f,7,13,5);g.DrawLine(pen,8,11,6,11.5f);g.DrawLine(pen,16,9,17.5f,7.5f);
   }else if(Kind==Effect.EdgeFog){
    g.DrawLine(pen,7.2f,9,12.3f,9);
    g.DrawLine(pen,15.6f,9,18.4f,9);
    g.DrawLine(pen,5.5f,13,20.5f,13);
    g.DrawLine(pen,7.5f,17,10.1f,17);
    g.DrawLine(pen,13.5f,17,18.7f,17);
   }else{
    using var frame=Round(6,6.8f,15,12,2.8f);g.DrawPath(pen,frame);
    g.DrawLines(pen,new PointF[]{new(6.8f,16),new(11,12.2f),new(14.4f,15.2f),new(17.7f,13),new(20.5f,15.8f)});
    g.DrawEllipse(pen,15.5f,9,1.4f,1.4f);
   }
   float x=wide-31;
   using var track=new SolidBrush(Checked?Color.FromArgb(45,199,104):Dark?Color.FromArgb(91,91,98):Color.FromArgb(155,155,160));
   using var rail=Round(x,6.6f,23,12.8f,6.4f);
   g.FillPath(track,rail);g.FillEllipse(Brushes.White,x+(Checked?11.8f:1.8f),8.4f,9.2f,9.2f);
   if(Kind!=Effect.EdgeFog){using var edge=new Pen(Color.FromArgb(48,dim),1);g.DrawLine(edge,wide-.45f,6,wide-.45f,20);}
   g.ResetTransform();
   if(!Simple){
    using var font=new Font("Microsoft YaHei UI",12*scale,FontStyle.Regular,GraphicsUnit.Pixel);
    TextRenderer.DrawText(g,Text,font,new Rectangle((int)(25*scale),0,(int)(60*scale),Height),Checked?text:dim,
     TextFormatFlags.VerticalCenter|TextFormatFlags.HorizontalCenter|TextFormatFlags.NoPadding|TextFormatFlags.SingleLine);
   }
  }
 }
}
