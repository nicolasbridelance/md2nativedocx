# Store screenshot in Word for Windows: opens a converted .docx (a copy, read-only), moves one flowchart box
# sideways so its connectors can be seen following it, selects it, and captures the Word window alone
# (PrintWindow: never the screen, other windows stay private). Refuses to run if Word is already open.
# Usage: powershell -ExecutionPolicy Bypass -File shoot-word-desktop.ps1 -Docx demo.docx -Label Revue -Out shot.png
param(
  [Parameter(Mandatory)] [string]$Docx,
  [Parameter(Mandatory)] [string]$Label,   # the text of the box to move
  [Parameter(Mandatory)] [string]$Out,
  [double]$Dx = 150,                       # points to the right
  [int]$Zoom = 100,
  [int]$Scroll = 0,                        # lines to scroll down once the flowchart is in view
  [int]$WidthPx = 1600,
  [int]$HeightPx = 900
)
$ErrorActionPreference = 'Stop'
if (Get-Process WINWORD -ErrorAction SilentlyContinue) { throw 'Word is open: close it first (this script drives its own Word).' }

Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Win {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr hwnd, int x, int y, int w, int h, bool repaint);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string cls, string title);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
}
'@
[void][Win]::SetProcessDPIAware()

# Same file name as the source (Word shows it in the title bar), in a folder of its own.
$folder = Join-Path ([IO.Path]::GetTempPath()) ("md2n-shot-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $folder | Out-Null
$copy = Join-Path $folder ([IO.Path]::GetFileName($Docx))
Copy-Item -LiteralPath $Docx -Destination $copy
$word = New-Object -ComObject Word.Application
try {
  $word.DisplayAlerts = 0
  $word.AutomationSecurity = 3
  $doc = $word.Documents.Open($copy, $false, $false, $false)
  $word.Visible = $true
  $word.WindowState = 0  # normal, so the window can be sized in pixels below
  $window = $word.ActiveWindow
  $window.View.Type = 3  # print layout
  $window.View.Zoom.Percentage = $Zoom
  $hwnd = [IntPtr]$window.Hwnd
  if ($hwnd -eq [IntPtr]::Zero) { $hwnd = [Win]::FindWindow('OpusApp', $null) }
  [void][Win]::MoveWindow($hwnd, 0, 0, $WidthPx, $HeightPx, $true)

  $box = $null
  foreach ($shape in $doc.Shapes) {
    if ($shape.Type -ne 20) { continue }  # msoCanvas
    $items = $shape.CanvasItems
    for ($i = 1; $i -le $items.Count; $i++) {
      $item = $items.Item($i)
      if (-not $item.Connector -and $item.TextFrame.HasText -and $item.TextFrame.TextRange.Text.Trim() -eq $Label) { $box = $item }
    }
    if ($box) { $shape.Select(); $window.ScrollIntoView($word.Selection.Range, $true); break }
  }
  if (-not $box) { throw "no flowchart box labelled '$Label'" }
  if ($Scroll -gt 0) { $window.SmallScroll($Scroll) }
  $box.IncrementLeft($Dx)
  $box.Select()
  Start-Sleep -Milliseconds 1500

  $rect = New-Object Win+RECT
  [void][Win]::GetWindowRect($hwnd, [ref]$rect)
  $bitmap = New-Object System.Drawing.Bitmap ($rect.Right - $rect.Left), ($rect.Bottom - $rect.Top)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $hdc = $graphics.GetHdc()
  [void][Win]::PrintWindow($hwnd, $hdc, 2)
  $graphics.ReleaseHdc($hdc)
  $graphics.Dispose()
  $bitmap.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
  $bitmap.Dispose()
  Write-Output "saved $Out"
} finally {
  if ($doc) { $doc.Close([ref]$false) }
  $word.Quit([ref]$false)
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
  Remove-Item -LiteralPath $folder -Recurse -ErrorAction SilentlyContinue
}
