<#
.SYNOPSIS
  Has real Word open, touch and save again each .docx named in a list, for scripts/test-roundtrip.mjs --word.

.DESCRIPTION
  One Word of its own per call: several calls can run side by side, and a Word already open is left alone. A letter
  is typed at the end of each document and deleted, so that Word writes the file again as after a person's work; or the
  edits given with the document are made (the switch in Edit-Document lists them).
  One line of JSON per file: its path, and the error if Word could not do it.

.PARAMETER List
  A UTF-8 text file with one line of JSON per document: { path, saveAs, edits }. With saveAs, the document is saved
  under another name (Save As) instead of in place. Each edit is a list: its name, then its arguments.
#>
param([Parameter(Mandatory = $true)][string]$List)
$ErrorActionPreference = 'Stop'

# The place of a text in the document, once. An edit that finds nothing is an error, never a test that passes.
function Find-Text($doc, [string]$text) {
  $range = $doc.Content
  $range.Find.ClearFormatting()
  if (-not $range.Find.Execute($text, $true)) { throw "not in the document: $text" }
  return $range
}

# The shape of a diagram that holds exactly this text, and its canvas.
function Find-Box($doc, [string]$text) {
  foreach ($shape in $doc.Shapes) {
    if ($shape.Type -ne 20) { continue }
    for ($i = 1; $i -le $shape.CanvasItems.Count; $i++) {
      $item = $shape.CanvasItems.Item($i)
      if ($item.Connector -or -not $item.TextFrame.HasText) { continue }
      if ($item.TextFrame.TextRange.Text.Trim() -eq $text) { return @{ canvas = $shape; box = $item } }
    }
  }
  throw "no box: $text"
}

# The first shape of a diagram with this name, or with this name and the number the CLI adds to make names unique. The
# names say which element of the source a shape draws.
function Find-Shape($doc, [string]$named) {
  foreach ($shape in $doc.Shapes) {
    if ($shape.Type -ne 20) { continue }
    for ($i = 1; $i -le $shape.CanvasItems.Count; $i++) {
      $item = $shape.CanvasItems.Item($i)
      if ($item.Name -cmatch "^$([regex]::Escape($named))( \d+)?$") { return $item }
    }
  }
  throw "no shape named: $named"
}

# The place of a text in a named shape.
function Find-ShapeText($doc, [string]$named, [string]$text) {
  $range = (Find-Shape $doc $named).TextFrame.TextRange
  $range.Find.ClearFormatting()
  if (-not $range.Find.Execute($text, $true)) { throw "not in ${named}: $text" }
  return $range
}

function Edit-Document($doc, $edit) {
  $name, $find, $rest = @($edit)
  $rest = @($rest)
  switch ($name) {
    # Words typed right after a text.
    'type-after' { (Find-Text $doc $find).InsertAfter($rest[0]) }
    'delete' { [void](Find-Text $doc $find).Delete() }
    'bold' { (Find-Text $doc $find).Bold = 1 }
    # Enter at the end of the text's paragraph, then words: Word chooses the new paragraph's style, as it does for a person.
    'enter-after' {
      $end = (Find-Text $doc $find).Paragraphs.Item(1).Range.End - 1
      $doc.Range($end, $end).Select()
      $doc.ActiveWindow.Selection.TypeParagraph()
      $doc.ActiveWindow.Selection.TypeText($rest[0])
    }
    # A row under the text's own, or a column to its right, one text per cell.
    'row-after' {
      (Find-Text $doc $find).Cells.Item(1).Select()
      $doc.ActiveWindow.Selection.InsertRowsBelow(1)
      $cells = @($doc.ActiveWindow.Selection.Cells | ForEach-Object { $_.Range })
      for ($i = 0; $i -lt $rest.Count; $i++) { $cells[$i].Text = $rest[$i] }
    }
    'column-after' {
      (Find-Text $doc $find).Cells.Item(1).Select()
      $doc.ActiveWindow.Selection.InsertColumnsRight()
      $cells = @($doc.ActiveWindow.Selection.Cells | ForEach-Object { $_.Range })
      for ($i = 0; $i -lt $rest.Count; $i++) { $cells[$i].Text = $rest[$i] }
    }
    'row-delete' { [void](Find-Text $doc $find).Rows.Item(1).Delete() }
    # Two cells of one column made one.
    'cells-merge' { (Find-Text $doc $find).Cells.Item(1).Merge((Find-Text $doc $rest[0]).Cells.Item(1)) }
    # A picture of the repository in a paragraph of its own after the text's, with its alternative text.
    'picture-after' {
      $end = (Find-Text $doc $find).Paragraphs.Item(1).Range.End - 1
      $doc.Range($end, $end).Select()
      $doc.ActiveWindow.Selection.TypeParagraph()
      $file = (Resolve-Path (Join-Path (Split-Path $PSScriptRoot) $rest[0])).Path
      $doc.ActiveWindow.Selection.InlineShapes.AddPicture($file, $false, $true).AlternativeText = $rest[1]
    }
    'box-text' { (Find-Box $doc $find).box.TextFrame.TextRange.Text = $rest[0] }
    'box-delete' { [void](Find-Box $doc $find).box.Delete() }
    # In a shape found by its name: words typed over others, a line typed under another, the shapes themselves deleted.
    'shape-text' { (Find-ShapeText $doc $find $rest[0]).Text = $rest[1] }
    'shape-line-after' { (Find-ShapeText $doc $find $rest[0]).InsertAfter("`r" + $rest[1]) }
    # One element may be drawn by several shapes of the same name (the cross of a lost message): all go.
    'shape-delete' {
      foreach ($named in @($find) + $rest) {
        if (-not $named) { continue }
        (Find-Shape $doc $named).Delete()
        while ($true) { try { $again = Find-Shape $doc $named } catch { break }; $again.Delete() }
      }
    }
    # A rectangle drawn in the diagram's canvas, linked to nothing.
    'box-add' {
      $box = (Find-Box $doc $find).canvas.CanvasItems.AddShape(1, 2, 2, 60, 24)
      $box.TextFrame.TextRange.Text = $rest[0]
    }
    # An arrow drawn in the canvas, attached to nothing: Word refuses to attach one by automation in a canvas (tried with
    # late and typed calls, every connection site), and a copied arrow loses what it was attached to.
    'arrow-add' { [void](Find-Box $doc $find).canvas.CanvasItems.AddConnector(1, 5, 5, 40, 40) }
    # In the canvas of the box with this text, in points from its corner: an arrow from one point to another, with a text above
    # it when there is one; a rectangle with a text.
    'arrow-draw' {
      $items = (Find-Box $doc $find).canvas.CanvasItems
      $x1, $y1, $x2, $y2 = $rest[0..3]
      $items.AddConnector(1, $x1, $y1, $x2, $y2).Line.EndArrowheadStyle = 2
      if ($rest.Count -gt 4) {
        $text = $items.AddTextbox(1, [Math]::Min($x1, $x2) + 10, $y1 - 17, [Math]::Abs($x2 - $x1) - 20, 16)
        $text.Line.Visible = 0
        $text.TextFrame.TextRange.Text = $rest[4]
      }
    }
    'box-draw' {
      $box = (Find-Box $doc $find).canvas.CanvasItems.AddShape(1, $rest[1], $rest[2], $rest[3], $rest[4])
      $box.TextFrame.TextRange.Text = $rest[0]
    }
    'smartart-text' {
      foreach ($shape in $doc.InlineShapes) {
        if (-not $shape.HasSmartArt) { continue }
        foreach ($node in $shape.SmartArt.AllNodes) {
          if ($node.TextFrame2.TextRange.Text -eq $find) { $node.TextFrame2.TextRange.Text = $rest[0]; return }
        }
      }
      throw "no SmartArt text: $find"
    }
    default { throw "unknown edit: $name" }
  }
}

$word = New-Object -ComObject Word.Application
try {
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $word.AutomationSecurity = 3
  foreach ($line in [IO.File]::ReadAllLines($List)) {
    $job = $line | ConvertFrom-Json
    $path = $job.path
    # Word swaps two files to save, which is refused while anything else (a virus scanner) reads one of them, and stays
    # refused for that open document: each try is a new copy, opened anew.
    for ($try = 1; $try -le 5; $try++) {
      $message = $null
      $doc = $null
      $copy = "$path.$try.docx"
      try {
        [IO.File]::Copy($path, $copy, $true)
        # Not read-only, not in the recent files, no conversion asked.
        $doc = $word.Documents.Open($copy, $false, $false, $false)
        $doc.TrackRevisions = $false
        if ($job.edits) {
          foreach ($edit in $job.edits) { Edit-Document $doc $edit }
        } else {
          $end = $doc.Content.End - 1
          $doc.Range($end, $end).InsertAfter('x')
          [void]$doc.Range($end, $end + 1).Delete()
        }
        $doc.Saved = $false
        if ($job.saveAs) {
          $copy = "$path.$try.as.docx"
          $doc.SaveAs2($copy, 12, $false, '', $false)
        } else { $doc.Save() }
      } catch { $message = $_.Exception.Message }
      if ($doc) { $doc.Close([ref]0) }
      if (-not $message) {
        try { [IO.File]::Copy($copy, $path, $true); break } catch { $message = $_.Exception.Message }
      }
      Start-Sleep -Milliseconds (300 * $try)
    }
    [Console]::Out.WriteLine((@{ path = $path; error = $message } | ConvertTo-Json -Compress))
  }
} finally {
  $word.Quit([ref]0)
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}
