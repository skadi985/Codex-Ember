using System;
using System.Runtime.InteropServices;

// Bind WebView2's visual directly to the window's compositor. The animation
// never travels through a CPU bitmap, a WPF Image, or a capture session.
internal sealed class Composition : IDisposable {
 [DllImport("dcomp.dll",ExactSpelling=true)]
 static extern int DCompositionCreateDevice(IntPtr dxgi,ref Guid id,[MarshalAs(UnmanagedType.Interface)] out Device device);
 [ComImport,Guid("C37EA93A-E7AA-450D-B16F-9746CB0407F3"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Device {
  void Commit();
  void WaitForCommitCompletion();
  void GetFrameStatistics(IntPtr info);
  void CreateTargetForHwnd(IntPtr hwnd,[MarshalAs(UnmanagedType.Bool)]bool above,out Target target);
  void CreateVisual(out IntPtr visual);
 }
 [ComImport,Guid("EACDD04C-117E-4E17-88F4-D1B12B0E3D89"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Target {void SetRoot(IntPtr root);}
 Device device;
 Target target;
 IntPtr visual;
 public object Root=>Marshal.GetObjectForIUnknown(visual);
 public Composition(IntPtr hwnd){
  var id=typeof(Device).GUID;
  Marshal.ThrowExceptionForHR(DCompositionCreateDevice(IntPtr.Zero,ref id,out device));
  device.CreateTargetForHwnd(hwnd,true,out target);
  device.CreateVisual(out visual);
  // SetRoot expects the IDCompositionVisual pointer, not a controlling unknown.
  target.SetRoot(visual);
  device.Commit();
 }
 public void Commit()=>device.Commit();
 public void Dispose(){
  target?.SetRoot(IntPtr.Zero);
  device?.Commit();
  if(visual!=IntPtr.Zero)Marshal.Release(visual);
  if(target!=null)Marshal.ReleaseComObject(target);
  if(device!=null)Marshal.ReleaseComObject(device);
 }
}
