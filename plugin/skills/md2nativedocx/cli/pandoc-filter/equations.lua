-- equations.lua — Pandoc Lua filter for what GitHub and AI assistants write that Pandoc's Markdown does not read as
-- meant: equations written GitHub's way or in a fenced code block, `<br>`, and the HTML tags of plain formatting.
--
-- `<br>` is the only way to break a line in a cell of a Markdown table. Pandoc keeps it as raw HTML, which its Word,
-- LibreOffice and PowerPoint writers drop, gluing the words on each side: it becomes Pandoc's own line break. A
-- paragraph of nothing but `<br>` is left as it is: there are no words to separate.
--
-- `<b>`, `<i>`, `<u>`, `<sub>`, `<sup>`, `<s>` and their synonyms are formatting Word has, dropped the same way: a pair
-- of them becomes Pandoc's own element, whatever its attributes, which are not read. A tag without its pair in the same
-- stretch of text stays raw, and pagebreaks.lua says it is left out, as it does of every other tag.
--
-- GitHub also takes an inline formula between `$` and backticks. Pandoc's Markdown reads it as an equation whose TeX
-- includes the backticks, which Word would show as quotes: they are taken off.
--
-- Pandoc's Markdown reads `$$…$$`. AI assistants and GitHub also write a formula as a fenced block, which Pandoc
-- keeps as code:
--   ```math    GitHub's syntax: always an equation.
--   ```latex   Claude's documents write their formulas so, but a document about LaTeX shows its code so too. An
--              equation only when the whole block is one formula (`is_formula` below); otherwise it stays code.
--              ```tex always stays code: the way to show a formula's source.
-- The block becomes Pandoc's own display `Math`, exactly what `$$…$$` gives: a native equation in a .docx or .odt.
--
-- One filter for every channel: md2nativedocx.lua runs it in the CLI (and so the VS Code extension and the MCP
-- server), and the browser converter hands this very file to pandoc.wasm on its first pass.
--
-- Security (AGENTS.md rule 2): no raw XML here. The text only ever goes through Pandoc's math writer.

-- Signs of LaTeX code rather than of one formula. The first two lines are what Pandoc's math reader accepts all the
-- same (definitions, emphasis of running text, comments). It refuses the others by itself, but Pandoc before 3.2
-- would then print a warning about a block that rightly stays code.
local CODE_ONLY = {
  '\\newcommand', '\\renewcommand', '\\providecommand', '\\DeclareMathOperator', '\\def%f[%A]',
  '\\textbf', '\\textit', '\\emph', '%f[%%\\]%%',
  '\\documentclass', '\\usepackage', '\\chapter', '\\[sub]*section', '\\item', '\\caption', '\\includegraphics', '\\cite',
  '\\input', '\\begin{document}', '\\begin{tabular', '\\begin{table', '\\begin{figure', '\\begin{tikz', '%f[$\\]%$', '%f[\\]\\%[', '%f[\\]\\%(',
}

-- The text as one display formula. A blank line ends a paragraph in TeX and is an error inside a formula.
local function display_math(text)
  return pandoc.Math('DisplayMath', (text:gsub('\n[ \t\r]*\n%s*', '\n'):gsub('^%s+', ''):gsub('%s+$', '')))
end

-- `read()` without the warnings Pandoc logs meanwhile (`pandoc.log.silence`, since Pandoc 3.2).
local function silently(read)
  if not (pandoc.log and pandoc.log.silence) then return read() end
  return select(2, pandoc.log.silence(read))
end

local function is_formula(text)
  -- A sign of mathematics: Pandoc's math reader takes plain words for a product of letters.
  if not text:find('[\\^_=]') then return false end
  for _, pattern in ipairs(CODE_ONLY) do
    if text:find(pattern) then return false end
  end
  -- Pandoc's own reader decides: a document, a `\section`, a list, a TikZ drawing or `$…$` is no formula to it, and
  -- it then writes the TeX as text, without `<math`.
  -- Silently: a block that stays code is not a formula gone wrong.
  local html = silently(function()
    return pandoc.write(pandoc.Pandoc({ pandoc.Para({ display_math(text) }) }), 'html', { html_math_method = 'mathml' })
  end)
  return html:find('<math', 1, true) ~= nil
end

local function is_br(inline)
  return inline.t == 'RawInline' and inline.format == 'html' and inline.text:lower():match('^<br%s*/?>$') ~= nil
end

local FORMATTING = {
  b = pandoc.Strong, strong = pandoc.Strong, i = pandoc.Emph, em = pandoc.Emph, u = pandoc.Underline, ins = pandoc.Underline,
  sub = pandoc.Subscript, sup = pandoc.Superscript, s = pandoc.Strikeout, strike = pandoc.Strikeout, del = pandoc.Strikeout,
}

-- The name of the formatting tag this inline is, and whether it is the closing one; nil for anything else.
local function formatting_tag(inline)
  if inline.t ~= 'RawInline' or inline.format ~= 'html' then return nil end
  local slash, name = inline.text:match('^<(/?)(%a+)%f[%s>][^>]*>$')
  name = name and name:lower()
  if not FORMATTING[name] then return nil end
  return name, slash == '/'
end

-- The inlines with each pair of formatting tags made the element it stands for; nil when there is none.
local function with_formatting(inlines)
  local out, open, found = pandoc.Inlines({}), {}, false
  for _, inline in ipairs(inlines) do
    out:insert(inline)
    local name, closing = formatting_tag(inline)
    if name and not closing then
      open[#open + 1] = { name = name, at = #out }
    elseif name then
      local pair = #open
      while pair > 0 and open[pair].name ~= name do pair = pair - 1 end
      if pair > 0 then
        local at, content = open[pair].at, pandoc.Inlines({})
        for i = at + 1, #out - 1 do content:insert(out[i]) end
        for _ = at, #out do out:remove() end
        out:insert(FORMATTING[name](content))
        -- What was opened inside and not closed there is in the content, as it was.
        for i = #open, pair, -1 do open[i] = nil end
        found = true
      end
    end
  end
  return found and out or nil
end

local function with_line_breaks(inlines)
  local breaks, words = false, false
  for _, inline in ipairs(inlines) do
    if is_br(inline) then breaks = true
    elseif inline.t ~= 'Space' and inline.t ~= 'SoftBreak' then words = true end
  end
  if not (breaks and words) then return nil end
  return inlines:map(function(inline) return is_br(inline) and pandoc.LineBreak() or inline end)
end

local equation_filter = {
  Inlines = function(inlines)
    local broken = with_line_breaks(inlines)
    return with_formatting(broken or inlines) or broken
  end,
  Math = function(math)
    local tex = math.mathtype == 'InlineMath' and math.text:match('^`([^`]*%S[^`]*)`$')
    return tex and pandoc.Math('InlineMath', tex) or nil
  end,
  CodeBlock = function(block)
    local language = block.classes[1]
    if language ~= 'math' and language ~= 'latex' then return nil end
    if not block.text:find('%S') then return nil end
    if language == 'latex' and not is_formula(block.text) then return nil end
    local paragraph = pandoc.Para({ display_math(block.text) })
    if block.identifier == '' then return paragraph end
    -- Kept as the target of a link (`[the formula](#energy)`).
    return pandoc.Div({ paragraph }, pandoc.Attr(block.identifier))
  end,
}

return { equation_filter }
