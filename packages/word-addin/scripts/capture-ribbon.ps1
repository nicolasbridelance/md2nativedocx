# Capture only Word's window (blank document, Home tab) with PrintWindow, for icon-sheet.mjs.
# Refuses if Word is open. The capture shows Microsoft's UI: keep it outside the repository.
# Remove the sideloaded dev add-in first (sideload.ps1 -Remove) so its spike groups are not in it.
param([string]$Out, [int]$WidthPt = 1100, [int]$HeightPt = 420)
$ErrorActionPreference = 'Stop'
if (Get-Process WINWORD -ErrorAction SilentlyContinue) { throw 'Word is already open' }
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class W {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
}
'@
[W]::SetProcessDPIAware() | Out-Null
$w = New-Object -ComObject Word.Application
try {
  $w.Visible = $true
  $d = $w.Documents.Add()
  $w.WindowState = 0
  $w.Left = 20; $w.Top = 20; $w.Width = $WidthPt; $w.Height = $HeightPt
  Start-Sleep -Seconds 4
  $h = [IntPtr]$w.ActiveWindow.Hwnd
  $r = New-Object W+RECT
  [W]::GetWindowRect($h, [ref]$r) | Out-Null
  $bmp = New-Object System.Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $dc = $g.GetHdc(); [W]::PrintWindow($h, $dc, 2) | Out-Null; $g.ReleaseHdc($dc)
  $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
  "$($bmp.Width)x$($bmp.Height)"
  $d.Close([ref]$false)
} finally {
  $w.Quit([ref]$false)
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($w) | Out-Null
}
