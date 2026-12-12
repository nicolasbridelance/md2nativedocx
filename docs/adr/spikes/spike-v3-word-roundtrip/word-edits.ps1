<#
.SYNOPSIS
  V3.0 spike: applies one typical human edit at a time to a generated .docx in real Word, and saves each
  result through Word, so the reader can be run on what Word really writes.

.DESCRIPTION
  Each scenario opens the input read-only, makes one edit through COM, and saves a copy named
  <OutDir>/<scenario>.docx (Word's own SaveAs2). The input is never modified; macros are disabled
  (AutomationSecurity = 3), links are not updated, every document is closed with Close(0) and Word is quit
  in `finally` (a hidden prompt would hang automation).

  Shapes are found by Name: since 2026-12-06 a node's name is its Mermaid id and an edge's is
  "<from>--<to>" (docs/specs/04-roadmap-and-open-decisions.md §5.2). A connector cannot be attached by COM
  (BeginConnect fails with "type mismatch", 2026-12-06), so "add a node" adds a shape without an edge.
#>
param(
  [Parameter(Mandatory = $true)][string]$Docx,
  [Parameter(Mandatory = $true)][string]$OutDir
)

$ErrorActionPreference = 'Stop'
$msoCanvas = 20
$wdFormatXMLDocument = 12
$msoShapeRectangle = 1

function Get-Canvas($doc) {
  foreach ($shape in $doc.Shapes) { if ($shape.Type -eq $msoCanvas) { return $shape } }
  throw 'no drawing canvas in the document'
}

# The canvas item with that Name; a borderless label has no name of ours, see Get-LabelAfter.
function Find-CanvasItem($canvas, [string]$name) {
  $items = $canvas.CanvasItems
  for ($i = 1; $i -le $items.Count; $i++) { if ($items.Item($i).Name -eq $name) { return $items.Item($i) } }
  throw "no canvas item named $name"
}

# This project draws each edge label as a text box right after its connector.
function Get-LabelAfter($canvas, [string]$connectorName) {
  $items = $canvas.CanvasItems
  for ($i = 1; $i -lt $items.Count; $i++) { if ($items.Item($i).Name -eq $connectorName) { return $items.Item($i + 1) } }
  throw "no connector named $connectorName"
}

$scenarios = [ordered]@{
  'relabel-node'  = { param($doc, $c) (Find-CanvasItem $c 'pack').TextFrame.TextRange.Text = 'Préparer le colis' }
  'relabel-edge'  = { param($doc, $c) (Get-LabelAfter $c 'check--pack').TextFrame.TextRange.Text = 'disponible' }
  'move-node'     = { param($doc, $c) $s = Find-CanvasItem $c 'wait'; $s.IncrementTop(24); $s.IncrementLeft(-12) }
  'recolour-node' = { param($doc, $c) (Find-CanvasItem $c 'order').Fill.ForeColor.RGB = 0x50B000 }
  'delete-node'   = { param($doc, $c) (Find-CanvasItem $c 'ship').Delete() }
  # Only the connector, as a person clicking it would: its label stays in the canvas.
  'delete-edge'   = { param($doc, $c) (Find-CanvasItem $c 'check--wait').Delete() }
  'add-node'      = {
    param($doc, $c)
    $s = $c.CanvasItems.AddShape($msoShapeRectangle, 10, 10, 90, 30)
    $s.TextFrame.TextRange.Text = 'Facturer'
  }
  'edit-prose'    = {
    param($doc, $c)
    $find = $doc.Content.Find
    $find.Execute('processus', $true, $true, $false, $false, $false, $true, 0, $false, 'circuit', 2) | Out-Null
    $doc.Paragraphs.Item($doc.Paragraphs.Count).Range.InsertParagraphAfter()
    $doc.Paragraphs.Item($doc.Paragraphs.Count).Range.Text = 'Un paragraphe ajouté dans Word.'
  }
}

New-Item -ItemType Directory -Force $OutDir | Out-Null
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$word.AutomationSecurity = 3
$updateLinks = $word.Options.UpdateLinksAtOpen
$word.Options.UpdateLinksAtOpen = $false
try {
  foreach ($name in $scenarios.Keys) {
    $doc = $word.Documents.Open($Docx, $false, $true, $false)
    try {
      & $scenarios[$name] $doc (Get-Canvas $doc)
      # A plain string: given Join-Path's PSObject-wrapped one, SaveAs2 never returns (measured 2026-12-12).
      $doc.SaveAs2([string]"$OutDir\$name.docx", $wdFormatXMLDocument, $false)
      Write-Output "ok    $name"
    } catch {
      Write-Output "FAIL  $name : $($_.Exception.Message)"
    } finally {
      $doc.Close(0)
    }
  }
} finally {
  $word.Options.UpdateLinksAtOpen = $updateLinks
  $word.Quit()
}
