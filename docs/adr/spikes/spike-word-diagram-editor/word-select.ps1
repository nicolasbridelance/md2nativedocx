param([string]$what)
$word=[Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application'); $d=$word.ActiveDocument
switch -regex ($what) {
 '^inline(\d+)$' { $d.InlineShapes.Item([int]$Matches[1]).Select() }
 '^shape(\d+)$' { $d.Shapes.Item([int]$Matches[1]).Select() }
 '^item(\d+)$' { $c=$d.Shapes.Item(1); "canvas items $($c.CanvasItems.Count)"; $c.CanvasItems.Item([int]$Matches[1]).Select() }
 '^cur(\d+)$' { $r=$d.Paragraphs.Item([int]$Matches[1]).Range; $word.Selection.SetRange($r.Start,$r.Start) }
 '^par(\d+)$' { $d.Paragraphs.Item([int]$Matches[1]).Range.Select() }
 '^undo$' { $d.Undo(1) }
 '^save$' { $d.Save() }
}
"$what -> sel type $($word.Selection.Type) $($word.Selection.Start)-$($word.Selection.End)"
