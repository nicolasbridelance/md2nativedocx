# Captures of the home page's "What you get" section, taken in the real Word, PowerPoint and LibreOffice.
# Each application window alone is captured (PrintWindow), never the screen; the title bar, which shows the
# Office account, is cut off by crop.py. Run convert.sh first, then crop.py. See README.md.
param([string]$only = "", [ValidateSet("fr", "en")][string]$lang = "fr", [switch]$probe)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing, UIAutomationClient, UIAutomationTypes
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class W32 {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  public struct RECT { public int L, T, R, B; }
}
"@
[W32]::SetProcessDPIAware() | Out-Null
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$out = if ($lang -eq "en") { Join-Path $here "out\en" } else { Join-Path $here "out" }
$raw = Join-Path $out "raw"; New-Item -ItemType Directory -Force $raw | Out-Null

function Save-Window([IntPtr]$h, [string]$name) {
  $r = New-Object W32+RECT; [W32]::GetWindowRect($h, [ref]$r) | Out-Null
  $bmp = New-Object System.Drawing.Bitmap(($r.R - $r.L), ($r.B - $r.T))
  $g = [System.Drawing.Graphics]::FromImage($bmp); $hdc = $g.GetHdc()
  [W32]::PrintWindow($h, $hdc, 2) | Out-Null
  $g.ReleaseHdc($hdc); $g.Dispose()
  $bmp.Save((Join-Path $raw "$name.png")); $bmp.Dispose()
  Write-Host "captured $name"
}

# Brings a ribbon tab to the front through UI Automation (no click, no key).
function Select-Tab([IntPtr]$h, [string]$tab) {
  $root = [System.Windows.Automation.AutomationElement]::FromHandle($h)
  $isTab = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::TabItem)
  $tabs = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $isTab)
  foreach ($t in $tabs) {
    if ($t.Current.Name -eq $tab) {
      $t.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern).Select(); Start-Sleep -Milliseconds 900; return
    }
  }
  throw "No ribbon tab '$tab'. Tabs: " + (($tabs | ForEach-Object { $_.Current.Name }) -join " | ")
}

function Want([string]$name) { return ($only -eq "" -or $only -eq $name) }

# --- Word ---------------------------------------------------------------------------------------------
if ((Want "formes") -or (Want "smartart") -or (Want "graphiques") -or (Want "document") -or (Want "pandoc")) {
  if (Get-Process WINWORD -ErrorAction SilentlyContinue) { throw "Word is already open: close it first (its documents would be on screen)." }
  $w = New-Object -ComObject Word.Application
  $w.Visible = $true
  try {
    function Open-Doc([string]$f, [int]$zoom) {
      $d = $w.Documents.Open((Join-Path $out $f), $false, $true)
      $win = $d.ActiveWindow; $win.WindowState = 1   # maximised
      $win.View.Type = 3                              # print layout
      $win.View.Zoom.Percentage = $zoom
      $win.DisplayRulers = $false
      $d.ShowSpellingErrors = $false; $d.ShowGrammaticalErrors = $false
      $win.Activate()
      return $d
    }
    function Hwnd($d) { return [IntPtr]$d.ActiveWindow.Hwnd }

    if (Want "formes") {
      $d = Open-Doc "formes.docx" 150
      $canvas = $d.Shapes.Item(1)
      $d.ActiveWindow.ScrollIntoView($canvas.Anchor, $true)
      foreach ($i in $canvas.CanvasItems) { if ($i.TextFrame.HasText -and $i.TextFrame.TextRange.Text.Trim() -eq $(if ($lang -eq "en") { "Security log" } else { "Journal sécurité" })) { $i.Select() } }
      Start-Sleep 1
      if ($probe) { Select-Tab (Hwnd $d) "?" }
      Select-Tab (Hwnd $d) "Format de forme"
      Save-Window (Hwnd $d) "word-formes"
      $d.Close([ref]$false)
    }
    if (Want "smartart") {
      $d = Open-Doc "smartart.docx" 120
      $d.InlineShapes.Item(1).Select(); Start-Sleep 1
      Select-Tab (Hwnd $d) "Conception de SmartArt"
      Save-Window (Hwnd $d) "word-smartart"
      $d.Close([ref]$false)
    }
    if (Want "graphiques") {
      $d = Open-Doc "graphiques.docx" 100
      $d.InlineShapes.Item(1).Select(); Start-Sleep 1
      Select-Tab (Hwnd $d) "Création de graphique"
      Save-Window (Hwnd $d) "word-graphiques"
      $d.Close([ref]$false)
    }
    if (Want "document") {
      $d = Open-Doc "document.docx" 100
      foreach ($t in $d.TablesOfFigures) { $t.Update() }
      $win = $d.ActiveWindow
      $win.View.RevisionsFilter.Markup = 2     # all markup
      $win.View.MarkupMode = 0                 # balloons in the margin
      $win.View.ShowRevisionsAndComments = $true
      $d.Paragraphs.Item(1).Range.Select(); $w.Selection.Collapse(1)
      Select-Tab (Hwnd $d) "Références"
      Save-Window (Hwnd $d) "word-tables-figures"
      # From the bottom up, so that the paragraph with the revisions lands at the top of the window.
      $body = $d.Revisions.Item(1).Range.Paragraphs.Item(1).Range
      $win.ActivePane.VerticalPercentScrolled = 100; Start-Sleep -Milliseconds 500
      $win.ScrollIntoView($body, $true); $win.SmallScroll(3); $body.Select(); $w.Selection.Collapse(1)
      Select-Tab (Hwnd $d) "Révision"
      Save-Window (Hwnd $d) "word-revisions"
      $d.Close([ref]$false)
    }
    if (Want "pandoc") {
      $d = Open-Doc "pandoc.docx" 100
      $d.Fields.Update() | Out-Null
      $pages = $d.ActiveWindow.Panes.Item(1).Pages
      for ($i = 1; $i -le $pages.Count; $i++) {
        $ms = New-Object System.IO.MemoryStream(, $pages.Item($i).EnhMetaFileBits)
        $mf = New-Object System.Drawing.Imaging.Metafile($ms)
        $bh = 3300; $bw = [int](3300 * $mf.Width / $mf.Height)
        $bmp = New-Object System.Drawing.Bitmap($bw, $bh)
        $g = [System.Drawing.Graphics]::FromImage($bmp); $g.Clear([System.Drawing.Color]::White)
        $g.DrawImage($mf, 0, 0, $bw, $bh); $bmp.Save((Join-Path $raw "pandoc-page$i.png"))
        $g.Dispose(); $bmp.Dispose()
      }
      Write-Host "rendered pandoc pages: $($pages.Count)"
      $d.Close([ref]$false)
    }
  } finally { $w.Quit([ref]$false) }
}

# --- PowerPoint ---------------------------------------------------------------------------------------
if (Want "pptx") {
  if (Get-Process POWERPNT -ErrorAction SilentlyContinue) { throw "PowerPoint is already open: close it first." }
  $p = New-Object -ComObject PowerPoint.Application
  try {
    $pres = $p.Presentations.Open((Join-Path $out "formes.pptx"), $true, $false, $true)
    $win = $pres.Windows.Item(1); $win.WindowState = 3   # maximised
    Start-Sleep 2
    $h = [IntPtr]$p.HWND
    Save-Window $h "pptx-formes"
    $pres.Close()
  } finally { $p.Quit() }
}

# --- LibreOffice --------------------------------------------------------------------------------------
if (Want "odt") {
  if (Get-Process soffice.bin -ErrorAction SilentlyContinue) { throw "LibreOffice is already open: close it first." }
  $soffice = "C:\Program Files\LibreOffice\program\soffice.exe"
  $profile = "file:///" + ((Join-Path $out "lo-profile") -replace "\\", "/")
  Start-Process $soffice -ArgumentList @("-env:UserInstallation=$profile", "--nologo", "--norestore", "--writer", (Join-Path $out "formes.odt"))
  $h = [IntPtr]::Zero
  for ($i = 0; $i -lt 60 -and $h -eq [IntPtr]::Zero; $i++) {
    Start-Sleep 1
    $proc = Get-Process soffice.bin -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like "formes*" }
    if ($proc) { $h = $proc.MainWindowHandle }
  }
  if ($h -eq [IntPtr]::Zero) { throw "LibreOffice window not found" }
  [W32]::ShowWindow($h, 3) | Out-Null; Start-Sleep 4
  Save-Window $h "lo-formes"
  Get-Process soffice.bin, soffice -ErrorAction SilentlyContinue | Stop-Process
}
