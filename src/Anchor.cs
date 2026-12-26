using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Automation;
using AE=System.Windows.Automation.AutomationElement;
using CT=System.Windows.Automation.ControlType;

// UIA geometry only. Hold the outer composer, never the editable text box alone.
internal sealed class Anchor {
 internal AE Box, Transcript;
 internal Rect Frame;
 internal bool Main,Side;
 internal static bool Usable(Rect a)=>!a.IsEmpty&&a.Width>=145&&a.Height>=36&&double.IsFinite(a.X+a.Y+a.Width+a.Height);
 internal static bool Fits(Rect a,Rect edit){
  // Preview attachments take an arbitrary number of rows above the editor.
  // The action row below the editor is the stable part of the layout.
  return Usable(a)&&!edit.IsEmpty&&a.Width>=edit.Width-2&&a.Width<=edit.Width+200
   &&a.Left<=edit.Left+2&&a.Right>=edit.Right-2&&a.Top<=edit.Top+2
   &&a.Bottom>=edit.Bottom+12&&a.Bottom<=edit.Bottom+170;
 }
 internal bool Prefer(Anchor old){
  if(old==null)return true;
  if(Side!=old.Side)return !Side;
  // The primary thread is on the left, independently of focus, attachment
  // height and the slightly different margins in a side chat.
  if(Frame.Right<=old.Frame.Left+3||old.Frame.Right<=Frame.Left+3)return Frame.Left<old.Frame.Left;
  if(Main!=old.Main)return Main;
  return Frame.Bottom>old.Frame.Bottom;
 }
 internal static Anchor Find(IntPtr hwnd){
  var root=AE.FromHandle(hwnd);
  var walker=TreeWalker.ControlViewWalker;
  var edits=root.FindAll(TreeScope.Descendants,new PropertyCondition(AE.ControlTypeProperty,CT.Edit));
  Anchor best=null;
  foreach(AE ed in edits){
   try{
    if(!(ed.Current.ClassName??"").Contains("ProseMirror"))continue;
    var r=ed.Current.BoundingRectangle;
    if(r.IsEmpty||r.Width<100||r.Height<1)continue;
    var hit=new Anchor();
    AE p=ed;
    for(int i=0;i<9;i++){
     p=walker.GetParent(p);if(p==null)break;
     var css=p.Current.ClassName??"";
     if(css.Contains("side-chat",StringComparison.OrdinalIgnoreCase)||css.Contains("sidechat",StringComparison.OrdinalIgnoreCase))hit.Side=true;
     if(css.Contains("thread-scroll-container")){hit.Main=true;hit.Transcript=p;}
     if(hit.Main&&i>=3)break;
     if(css.Contains("app-shell-left-panel")){hit.Side=true;break;}
     if(!hit.Main){
      var rect=p.Current.BoundingRectangle;
      if(Fits(rect,r)&&(hit.Box==null||css=="contents"&&rect.Top<hit.Frame.Top)){
       hit.Box=p;hit.Frame=rect;
      }
     }
     if(p.Current.ControlType==CT.Document)break;
    }
    if(hit.Box!=null&&hit.Prefer(best))best=hit;
   }catch(ElementNotAvailableException){}
  }
  return best;
 }
 internal Rect Read(){
  // Re-reading this single property avoids traversing the conversation at 20 Hz.
  var b=Box.Current.BoundingRectangle;
  return Usable(b)?b:Rect.Empty;
 }
 internal int[][] Rows(Rect frame,int ox,int oy){
  var rows=new List<int[]>();
  if(Transcript==null)return rows.ToArray();
  var request=new CacheRequest {AutomationElementMode=AutomationElementMode.None};
  request.Add(AE.BoundingRectangleProperty);
  using(request.Activate()){
   var labels=Transcript.FindAll(TreeScope.Descendants,new PropertyCondition(AE.ControlTypeProperty,CT.Text));
   foreach(AE label in labels){
    var l=label.Cached.BoundingRectangle;
    if(l.Width>3&&l.Height>3&&l.Bottom>frame.Y-frame.Width*.77&&l.Y<frame.Y-1&&l.Right>frame.Left&&l.Left<frame.Right)
      rows.Add(new[]{(int)l.X-ox,(int)l.Y-oy,(int)l.Width,(int)Math.Min(frame.Y-l.Y,l.Height)});
   }
  }
  return rows.ToArray();
 }
}
