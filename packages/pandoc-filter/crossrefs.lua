-- crossrefs.lua — Pandoc Lua filter for numbered captions and cross-references (TODO.md §5.1).
--
-- Syntax: pandoc-crossref's, the most widespread, and Quarto's. A figure, a diagram or a table labelled
-- `fig:x` / `tbl:x` (or `fig-x` / `tbl-x`) gets a numbered caption, and `@fig:x` refers to it:
--   ![A cat](cat.png){#fig:cat}           an image
--   ```{.mermaid #fig:flow caption="…"}   a diagram (also `fig-cap="…"`, or Quarto's `%%| label: fig-flow`
--                                         and `%%| fig-cap: "…"` lines at the top of the diagram)
--   : Caption {#tbl:data}                 a table (Pandoc 3.1.3 leaves the attribute in the caption text,
--                                         later versions read it into the table's identifier: both handled)
--   @fig:cat → "figure 1"   @Fig:cat → "Figure 1"   [-@fig:cat] → "1"   [@fig:a; @fig:b] → "figures 1 and 2"
-- Only labelled items are numbered, as pandoc-crossref does: a document without labels is left as it was.
--
-- In a .docx the numbers are Word's own fields, as Insert Caption and Insert Cross-reference write them: a
-- `SEQ Figure` field in the caption, inside a hidden bookmark, and a `REF` field to that bookmark for each
-- reference. Word renumbers them (F9) and lists them in a table of figures. The label is the document
-- language's word (`Tableau` in French), the one Word itself uses, so a caption added later in Word continues
-- the same sequence. In a .odt they are LibreOffice's sequence fields (`text:sequence`, `text:sequence-ref`).
-- Other formats get the same text, without fields. The cached field results are the numbers computed here, so
-- the document reads right before any update.
--
-- Lists of figures and tables (ADR 0021 part A): `lof: true` and `lot: true` in the front matter, as for LaTeX,
-- titled by `lofTitle`/`lotTitle` (pandoc-crossref's names) or else by the words LaTeX's babel uses in the
-- document language. They go where the table of contents goes in a .docx (under the title block, else after the
-- first level-1 heading: postprocess.mjs's repositionTocAfterTitle), in LaTeX's order: contents, figures, tables. In a
-- .docx each is Word's own table of figures, a `TOC \h \z \c "<caption word>"` field whose cached result is the
-- list computed here (number and caption; the page numbers are Word's to compute, which it does when it updates
-- the field, offered on opening: postprocess.mjs sets `w:updateFields`). In a .odt it is LibreOffice's
-- `text:illustration-index` with the same cached list. Other formats get the list as text.
--
-- Two passes. `wrap` runs before the diagrams are drawn and needs no output format: a captioned diagram block
-- becomes a `Div` with class `md2n-figure` holding the block, so the label and caption survive the block being
-- replaced by its drawing (by md2nativedocx.lua in the CLI, or by the browser converter, which runs this file
-- on its first `markdown → json` pass). `number` runs on the final pass: it numbers, writes the captions and
-- replaces the references.
--
-- Security (AGENTS.md rule 2): document text (captions, labels) goes through Pandoc's writer, except in the
-- cached lists of figures and tables, where each caption is reduced to plain text and escaped before it enters
-- the XML. The other raw XML here is fixed text, numbers, bookmark names built from a counter, and labels from the
-- constant table below, escaped all the same. A label (`fig:cat`) enters the XML only as the hexadecimal digits of its
-- bytes (below). Rule 3: the references are fields to a bookmark or a sequence inside the document, never a link out of it.
--
-- The label itself is kept in a .docx, for the way back to Markdown, in the name of more hidden bookmarks around the
-- caption's word and number. Read by packages/cli/src/word/word-crossrefs.mjs (keep the two in step):
--
--   _md2nName_<n>_<part>_<hexadecimal digits>
--
-- `<n>` is the caption's number in `_Ref_md2n_<n>`, `<part>` counts from 0: a bookmark's name holds 40 characters at
-- most, so a label longer than 11 bytes takes several. One longer than ten parts is not kept.

local DIAGRAM_LANGUAGES = { mermaid = true, plantuml = true, puml = true }
local FIGURE_CLASS = 'md2n-figure'
-- Marks the caption paragraph of a diagram, for md2nativedocx.lua's landscape sections (a caption stays with
-- its diagram).
local CAPTION_ATTRIBUTE = 'md2n-caption'

-- The words of a caption and a reference, per language (Pandoc's `lang`, else English). `lower`: whether a
-- reference in running text writes the label in lower case (`see figure 2`), which German nouns and Chinese do
-- not. `sep`: between the number and the caption text (French puts a no-break space before the colon,
-- Russian GOST a dash). `lof`, `lot`: the titles of the lists of figures and tables, LaTeX's own (babel's
-- `\listfigurename` and `\listtablename`, ctex's for Chinese), so that the same front matter titles them alike
-- in a PDF. `toc`: the title of the table of contents, which Pandoc writes in English whatever the language
-- (`Table of Contents` in a .docx, nothing in a .odt) unless `toc-title` is given: babel's `\contentsname`,
-- except in English, where it is Pandoc's own. `comma`: between the numbers of a list of references, when
-- not `,`. `abstract`: the title over the abstract, only where Pandoc has none: it translates it for the other
-- languages, but looks for Chinese in `translations/zh.yaml`, while its files are `zh-Hans` and `zh-Hant`
-- (seen with 3.14 and 3.15), and the title was missing. The word is the same in both scripts.
local WORDS = {
  en = { fig = 'Figure', tbl = 'Table', figs = 'figures', tbls = 'tables', ['and'] = 'and', sep = ': ', lower = true,
    lof = 'List of Figures', lot = 'List of Tables', toc = 'Table of Contents' },
  fr = { fig = 'Figure', tbl = 'Tableau', figs = 'figures', tbls = 'tableaux', ['and'] = 'et', sep = '\u{A0}: ', lower = true,
    lof = 'Table des figures', lot = 'Liste des tableaux', toc = 'Table des matières' },
  de = { fig = 'Abbildung', tbl = 'Tabelle', figs = 'Abbildungen', tbls = 'Tabellen', ['and'] = 'und', sep = ': ', lower = false,
    lof = 'Abbildungsverzeichnis', lot = 'Tabellenverzeichnis', toc = 'Inhaltsverzeichnis' },
  es = { fig = 'Figura', tbl = 'Tabla', figs = 'figuras', tbls = 'tablas', ['and'] = 'y', sep = ': ', lower = true,
    lof = 'Índice de figuras', lot = 'Índice de tablas', toc = 'Índice general' },
  ru = { fig = 'Рисунок', tbl = 'Таблица', figs = 'рисунки', tbls = 'таблицы', ['and'] = 'и', sep = ' – ', lower = true,
    lof = 'Список иллюстраций', lot = 'Список таблиц', toc = 'Содержание' },
  zh = { fig = '图', tbl = '表', figs = '图', tbls = '表', ['and'] = '和', sep = ' ', lower = false,
    lof = '插图', lot = '表格', toc = '目录', abstract = '摘要' },
  -- Arabic: Word's own caption labels; arabi's list titles.
  ar = { fig = 'شكل', tbl = 'جدول', figs = 'الأشكال', tbls = 'الجداول', ['and'] = 'و', comma = '،', sep = ': ', lower = false,
    lof = 'قائمة الأشكال', lot = 'قائمة الجداول', toc = 'المحتويات' },
}

-- `fig:x`, `fig-x`, `Fig:x` → 'fig', 'fig:x' (the key: either separator, first letter in lower case, so the two
-- syntaxes can be mixed), capitalised; nil otherwise.
local function parse_label(id)
  if type(id) ~= 'string' then return nil end
  local kind = id:match('^([FfTt][ib][gl])[:%-]')
  if not kind then return nil end
  local lower = kind:lower()
  if lower ~= 'fig' and lower ~= 'tbl' then return nil end
  if #id <= 4 then return nil end
  return lower, lower .. ':' .. id:sub(5), kind:sub(1, 1) ~= lower:sub(1, 1)
end

local function escape_xml(s)
  return (s:gsub('&', '&amp;'):gsub('<', '&lt;'):gsub('>', '&gt;'):gsub('"', '&quot;'):gsub("'", '&apos;'))
end

local function capitalised(word)
  local first = utf8.offset(word, 2)
  if not first then return word:upper() end
  return word:sub(1, first - 1):upper() .. word:sub(first)
end

-- Lower case of a label word: ASCII and the Cyrillic and Latin-1 letters these labels use.
local function lowered(word)
  local out = {}
  for _, code in utf8.codes(word) do
    if code >= 0x41 and code <= 0x5A then code = code + 32
    elseif code >= 0x410 and code <= 0x42F then code = code + 32
    elseif code >= 0xC0 and code <= 0xDE and code ~= 0xD7 then code = code + 32 end
    out[#out + 1] = utf8.char(code)
  end
  return table.concat(out)
end

-- Pass 1: wrap -----------------------------------------------------------------------------------------------

-- Quarto's chunk options at the top of a diagram: `%%| label: fig-x`, `%%| fig-cap: "…"` (`'| ` in PlantUML).
local function chunk_options(text)
  local options = {}
  for line in text:gmatch('[^\n]+') do
    local key, value = line:match("^%s*[%%']%%?|%s*([%w%-]+)%s*:%s*(.-)%s*$")
    if not key then break end
    value = value:match('^"(.*)"$') or value:match("^'(.*)'$") or value
    options[key] = value
  end
  return options
end

local function wrap_diagram(block)
  if not DIAGRAM_LANGUAGES[block.classes[1]] then return nil end
  local options = chunk_options(block.text)
  local id = block.identifier ~= '' and block.identifier or options.label or ''
  local caption = block.attributes.caption or block.attributes['fig-cap'] or options['fig-cap']
  if not parse_label(id) and not caption then return nil end
  local attributes = {}
  if caption then attributes.caption = caption end
  local inner = block:clone()
  inner.identifier = ''
  inner.attributes.caption = nil
  inner.attributes['fig-cap'] = nil
  return pandoc.Div({ inner }, pandoc.Attr(id, { FIGURE_CLASS }, attributes))
end

local wrap_filter = {
  CodeBlock = wrap_diagram,
}

-- Pass 2: number ---------------------------------------------------------------------------------------------

local is_docx = FORMAT == 'docx'
local is_odt = FORMAT == 'odt' or FORMAT == 'opendocument'

-- Pandoc's own bookmark ids are small counters; these start far above them.
local BOOKMARK_ID_BASE = 900000
-- Those of the kept labels, ten a caption: apart from these and from codeblocks.lua's (600000 to 800000 and up).
local LABEL_ID_BASE = 500000
local LABEL_PART_BYTES = 11
local LABEL_PARTS_MAX = 10
-- The captions whose labels have a place in that range of ids, and in 40 characters.
local LABEL_CAPTIONS_MAX = 9999

local words
local targets -- key → { kind, number, index, id, text }
local counters
local target_count
local missing -- labels already reported as missing

local function warn(message)
  -- pandoc.wasm (the browser converter) has no stderr a filter can write to: there, Pandoc's own log, which the
  -- page shows with the other warnings.
  if pandoc.system.os == 'wasi' and pandoc.log then
    pandoc.log.warn(message)
    return
  end
  -- After the diagrams' markers on the same stream: this line resets the attribution (diagramWarnings.mjs).
  io.stderr:write('md2nativedocx-document:\n')
  io.stderr:write('md2nativedocx: ' .. message .. '\n')
  io.stderr:flush()
end

-- A table caption's trailing `{#tbl:x}`, as Pandoc 3.1.3 leaves it: the label, and the caption without it.
local function caption_label(caption)
  local block = caption.long[#caption.long]
  if not block or (block.t ~= 'Plain' and block.t ~= 'Para') then return nil end
  local last = block.content[#block.content]
  if not last or last.t ~= 'Str' then return nil end
  local id = last.text:match('^{#([^%s}]+)}$')
  if not id or not parse_label(id) then return nil end
  return id, function()
    block.content:remove(#block.content)
    while #block.content > 0 and (block.content[#block.content].t == 'Space' or block.content[#block.content].t == 'SoftBreak') do
      block.content:remove(#block.content)
    end
  end
end

local function block_label(block)
  if block.t == 'Figure' then return block.identifier end
  if block.t == 'Div' and block.classes:includes(FIGURE_CLASS) then return block.identifier end
  if block.t == 'Table' then
    if parse_label(block.identifier) then return block.identifier end
    return (caption_label(block.caption))
  end
  return nil
end

local function collect(doc)
  doc:walk({
    traverse = 'topdown',
    Block = function(block)
      local id = block_label(block)
      local kind, key = parse_label(id)
      if not kind then return nil end
      if (kind == 'tbl') ~= (block.t == 'Table') then
        warn('label ' .. key .. ' is on a ' .. (block.t == 'Table' and 'table' or 'figure') .. ': ignored')
        return nil
      end
      if targets[key] then
        warn('label ' .. key .. ' is used twice: references point to the first one')
        return nil
      end
      counters[kind] = counters[kind] + 1
      target_count = target_count + 1
      targets[key] = { kind = kind, number = counters[kind], index = target_count, id = kind .. id:sub(4) }
    end,
  })
end

-- Whether references are being written as plain text, for the cached lists of figures and tables.
local plain = false

local function raw(text)
  return pandoc.RawInline(is_docx and 'openxml' or 'opendocument', text)
end

local function docx_text_run(text)
  return '<w:r><w:t xml:space="preserve">' .. escape_xml(text) .. '</w:t></w:r>'
end

local function docx_field(instruction, result)
  return '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ' .. escape_xml(instruction) ..
    ' </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>' .. docx_text_run(result) ..
    '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
end

-- Two hidden bookmarks per target, as Word's cross-references use: label and number, and the number alone.
local function bookmark_name(target, number_only)
  return '_Ref_md2n_' .. target.index .. (number_only and '_n' or '')
end

-- The two ends of the bookmarks that keep a caption's label, empty when it is too long.
local function label_bookmarks(target)
  local id = target.id
  local parts = math.ceil(#id / LABEL_PART_BYTES)
  if parts > LABEL_PARTS_MAX or target.index > LABEL_CAPTIONS_MAX then return '', '' end
  local starts, ends = {}, {}
  for part = 0, parts - 1 do
    local digits = id:sub(part * LABEL_PART_BYTES + 1, (part + 1) * LABEL_PART_BYTES):gsub('.', function(c) return string.format('%02x', c:byte()) end)
    local bookmark_id = LABEL_ID_BASE + LABEL_PARTS_MAX * target.index + part
    starts[#starts + 1] = '<w:bookmarkStart w:id="' .. bookmark_id .. '" w:name="_md2nName_' .. target.index .. '_' .. part .. '_' .. digits .. '"/>'
    ends[#ends + 1] = '<w:bookmarkEnd w:id="' .. bookmark_id .. '"/>'
  end
  return table.concat(starts), table.concat(ends)
end

local function odf_ref_name(target)
  return 'md2nRef' .. target.index
end

-- The inlines that open a numbered caption: "Figure 3" and the separator.
local function caption_prefix(target)
  local label = words[target.kind]
  local number = tostring(target.number)
  if is_docx and not plain then
    local full, digits = bookmark_name(target, false), bookmark_name(target, true)
    local full_id, digits_id = BOOKMARK_ID_BASE + 2 * target.index, BOOKMARK_ID_BASE + 2 * target.index + 1
    local label_starts, label_ends = label_bookmarks(target)
    -- The word as text, not raw XML, so that Pandoc's plain-text forms of the caption (a table's `w:tblCaption`,
    -- read by accessibility tools) keep it.
    return pandoc.Inlines({
      -- `_Ref_md2n_` first: Pandoc knows bookmarks that start together by the name of the first.
      raw('<w:bookmarkStart w:id="' .. full_id .. '" w:name="' .. full .. '"/>' .. label_starts),
      pandoc.Str(label .. ' '),
      raw('<w:bookmarkStart w:id="' .. digits_id .. '" w:name="' .. digits .. '"/>' ..
        docx_field('SEQ ' .. label .. ' \\* ARABIC', number) ..
        '<w:bookmarkEnd w:id="' .. digits_id .. '"/>' .. label_ends .. '<w:bookmarkEnd w:id="' .. full_id .. '"/>'),
      pandoc.Str(words.sep),
    })
  end
  if is_odt and not plain then
    local name = escape_xml(label)
    return pandoc.Inlines({
      pandoc.Str(label .. ' '),
      raw('<text:sequence text:ref-name="' .. odf_ref_name(target) .. '" text:name="' .. name .. '" text:formula="ooow:' ..
        name .. '+1" style:num-format="1">' .. number .. '</text:sequence>'),
      pandoc.Str(words.sep),
    })
  end
  return pandoc.Inlines({ pandoc.Str(label .. ' ' .. number .. words.sep) })
end

local function prepend_caption(blocks, target)
  local first = blocks[1]
  if not first or (first.t ~= 'Plain' and first.t ~= 'Para') then
    first = pandoc.Plain({})
    blocks:insert(1, first)
  end
  local prefix = caption_prefix(target)
  if #first.content == 0 then
    -- No caption text: "Figure 3" alone, without the separator.
    prefix:remove(#prefix)
  end
  prefix:extend(first.content)
  first.content = prefix
end

-- One reference: "figure 3", "Figure 3", or "3".
local function reference_inlines(target, capital, number_only)
  local label = words[target.kind]
  local number = tostring(target.number)
  local text = number
  if not number_only then
    text = (capital or not words.lower) and label .. ' ' .. number or lowered(label) .. ' ' .. number
  end
  if is_docx and not plain then
    if number_only then
      return pandoc.Inlines({ raw(docx_field('REF ' .. bookmark_name(target, true) .. ' \\h', number)) })
    end
    local switch = (capital or not words.lower) and '' or ' \\* Lower'
    return pandoc.Inlines({ raw(docx_field('REF ' .. bookmark_name(target, false) .. switch .. ' \\h', text)) })
  end
  if is_odt and not plain then
    local ref = '<text:sequence-ref text:reference-format="%s" text:ref-name="' .. odf_ref_name(target) .. '">%s</text:sequence-ref>'
    if number_only then return pandoc.Inlines({ raw(ref:format('value', number)) }) end
    if capital or not words.lower then return pandoc.Inlines({ raw(ref:format('category-and-value', escape_xml(text))) }) end
    -- LibreOffice has no lower-case switch: the word as text, the number as the field.
    return pandoc.Inlines({ pandoc.Str(lowered(label) .. ' '), raw(ref:format('value', number)) })
  end
  return pandoc.Inlines({ pandoc.Str(text) })
end

-- Several references in one citation: "figures 1 and 2", "figure 1 and table 2".
local function joined(parts, conjunction)
  local out = pandoc.Inlines({})
  for i, part in ipairs(parts) do
    if i > 1 then
      if i == #parts then
        out:extend({ pandoc.Space(), pandoc.Str(conjunction), pandoc.Space() })
      else
        out:extend({ pandoc.Str(words.comma or ','), pandoc.Space() })
      end
    end
    out:extend(part)
  end
  return out
end

local function group_inlines(group, capital)
  if #group == 1 then return reference_inlines(group[1].target, capital, group[1].number_only) end
  local numbers = {}
  for _, entry in ipairs(group) do numbers[#numbers + 1] = reference_inlines(entry.target, false, true) end
  local plural = words[group[1].target.kind .. 's']
  if capital then plural = capitalised(plural) end
  local out = pandoc.Inlines({ pandoc.Str(plural), pandoc.Space() })
  out:extend(joined(numbers, words['and']))
  return out
end

local function cite_references(cite)
  local entries = {}
  for _, citation in ipairs(cite.citations) do
    local kind, key, capital = parse_label(citation.id)
    if not kind then return nil end -- not ours: a bibliography citation (citeproc's), or mixed
    local target = targets[key]
    if not target then
      if not missing[key] then
        missing[key] = true
        warn('no figure or table is labelled ' .. key .. ': reference left as written')
      end
      return nil
    end
    entries[#entries + 1] = { target = target, capital = capital, number_only = citation.mode == 'SuppressAuthor', citation = citation }
  end
  -- Consecutive references to the same kind share one label: "figures 1 and 2".
  local groups = {}
  for _, entry in ipairs(entries) do
    local last = groups[#groups]
    if last and not entry.number_only and not last[1].number_only and last[1].target.kind == entry.target.kind
      and #entry.citation.prefix == 0 and #last[#last].citation.suffix == 0 then
      last[#last + 1] = entry
    else
      groups[#groups + 1] = { entry }
    end
  end
  local parts = {}
  for _, group in ipairs(groups) do
    local part = pandoc.Inlines({})
    local first, last = group[1].citation, group[#group].citation
    if #first.prefix > 0 then
      part:extend(first.prefix)
      part:insert(pandoc.Space())
    end
    part:extend(group_inlines(group, group[1].capital))
    part:extend(last.suffix)
    parts[#parts + 1] = part
  end
  return joined(parts, words['and'])
end

local function document_language(meta)
  local lang = meta.lang and pandoc.utils.stringify(meta.lang) or ''
  return (lang:match('^(%a+)') or 'en'):lower()
end

-- Every diagram takes the paragraph style Pandoc gives an image: `Figure`, which centres it and sets
-- it apart from the heading or text around it in the reference documents, or `Captioned Figure` (.odt:
-- `FigureWithCaption`), which also keeps it with its caption. A style rather than direct formatting, so a person's own template decides. The core writes
-- the drawing in a paragraph without properties, under the diagram's title when it has one (aligned left, like a
-- drawing without a style): that title takes the same style, to stay over its drawing. Anything else is left as
-- it is. Only the first drawing's paragraph matches: the text inside the shapes holds no drawing.
local CORE_TITLE = '<w:pPr><w:keepNext/><w:jc w:val="left"/></w:pPr>'

local function styled_drawing(block, style)
  if block.t ~= 'RawBlock' then return nil end
  if is_odt and block.format == 'opendocument' then
    -- A captioned note (a type not drawn in a .odt) stays with its caption too; one without a caption is plain text.
    -- The core gives a diagram's title a style based on `Figure`: only the drawing under it is styled here.
    local styled = '<text:p text:style-name="' .. style .. '">'
    local text, count = block.text:gsub('<text:p>(<draw:g )', styled .. '%1', 1)
    if count == 0 and style ~= 'Figure' then text, count = block.text:gsub('^<text:p>', styled) end
    return count > 0 and pandoc.RawBlock('opendocument', text) or nil
  end
  if not is_docx or block.format ~= 'openxml' then return nil end
  local text, count = block.text:gsub('(<w:p[^>]*>)(%s*<w:r>%s*<w:drawing>)',
    '%1<w:pPr><w:pStyle w:val="' .. style .. '"/></w:pPr>%2', 1)
  if count == 0 then return nil end
  local first, last = text:find(CORE_TITLE, 1, true)
  if first and first < text:find('<w:drawing>', 1, true) then
    text = text:sub(1, first - 1) .. '<w:pPr><w:pStyle w:val="Figure"/><w:keepNext/></w:pPr>' .. text:sub(last + 1)
  end
  return pandoc.RawBlock('openxml', text)
end

-- A wrapped diagram: its drawing (or its code, when the core could not read it), then its caption paragraph.
local function unwrap_figure(div)
  local target = targets[select(2, parse_label(div.identifier)) or '']
  local caption = pandoc.Blocks({})
  if div.attributes.caption then
    -- Read here, after the walk over the document's inlines: references in it are replaced on the spot.
    local inlines = pandoc.utils.blocks_to_inlines(pandoc.read(div.attributes.caption, 'markdown').blocks)
    caption = pandoc.Blocks({ pandoc.Plain(inlines:walk({ Cite = cite_references })) })
  end
  if target then prepend_caption(caption, target) end
  local out = pandoc.Blocks({})
  for _, block in ipairs(div.content) do out:insert(styled_drawing(block, is_odt and 'FigureWithCaption' or 'CaptionedFigure') or block) end
  if #caption > 0 then
    local style = (is_docx and 'Image Caption') or (is_odt and 'FigureCaption') or nil
    local attributes = { [CAPTION_ATTRIBUTE] = '1' }
    if style then attributes['custom-style'] = style end
    out:insert(pandoc.Div({ pandoc.Para(caption[1].content) }, pandoc.Attr('', {}, attributes)))
  end
  return out
end

-- Lists of figures and tables (ADR 0021 part A) -----------------------------------------------------------

-- Formats whose own template writes the lists from `lof`/`lot` (Pandoc's LaTeX and ConTeXt), and a deck.
local OWN_LISTS = { latex = true, beamer = true, context = true, pptx = true }

-- Inlines as plain text, with the references written out ("figure 2") rather than as fields.
local function plain_text(inlines)
  plain = true
  local ok, text = pcall(function() return pandoc.utils.stringify(pandoc.Inlines(inlines):walk({ Cite = cite_references })) end)
  plain = false
  if not ok then error(text, 0) end
  return text
end

-- Each target's caption as plain text, for the lists: read before the captions are numbered and their references
-- become fields. The block counted by `collect` for a label is the first one of the right kind.
local function collect_caption_texts(doc)
  doc:walk({
    traverse = 'topdown',
    Block = function(block)
      local _, key = parse_label(block_label(block))
      local target = key and targets[key]
      if not target or target.text or (target.kind == 'tbl') ~= (block.t == 'Table') then return nil end
      local inlines
      if block.t == 'Figure' or block.t == 'Table' then
        inlines = pandoc.utils.blocks_to_inlines(block.caption.long)
      elseif block.attributes.caption then
        inlines = pandoc.utils.blocks_to_inlines(pandoc.read(block.attributes.caption, 'markdown').blocks)
      else
        inlines = pandoc.Inlines({})
      end
      local text = plain_text(inlines)
      -- A table's `{#tbl:x}` left in its caption by Pandoc 3.1.3.
      if block.t == 'Table' then text = text:gsub('%s*{#[^%s}]+}$', '') end
      target.text = text
    end,
  })
end

local function list_entries(kind)
  local entries = {}
  for _, target in pairs(targets) do
    if target.kind == kind then entries[#entries + 1] = target end
  end
  table.sort(entries, function(a, b) return a.number < b.number end)
  return entries
end

-- "Figure 2: The flow", as the caption reads.
local function entry_text(target)
  local head = words[target.kind] .. ' ' .. target.number
  if target.text and target.text ~= '' then return head .. words.sep .. target.text end
  return head
end

-- Word's table of figures: its title in the style Pandoc gives the table of contents' title, then one paragraph
-- per entry in Word's `Table of Figures` style, the field opening in the first and closing in the last.
local function docx_list(kind, title)
  local entries = list_entries(kind)
  local style = '<w:pPr><w:pStyle w:val="TableofFigures"/></w:pPr>'
  local open = '<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\h \\z \\c &quot;' ..
    escape_xml(words[kind]) .. '&quot; </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>'
  local close = '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
  local paragraphs = {}
  if #entries == 0 then paragraphs[1] = '<w:p>' .. style .. open .. close .. '</w:p>' end
  for i, target in ipairs(entries) do
    -- Plain text, without the links Word puts in its own entries (`\h`): when Word updates the field it deletes the
    -- bookmarks the old entries linked to, and a link to a caption's bookmark would take the references to that
    -- caption with it ("Error! Reference source not found", seen in Word 2026-12-17). Word adds its own links.
    paragraphs[i] = '<w:p>' .. style .. (i == 1 and open or '') .. docx_text_run(entry_text(target)) .. (i == #entries and close or '') .. '</w:p>'
  end
  return {
    pandoc.Div({ pandoc.Para({ pandoc.Str(title) }) }, pandoc.Attr('', {}, { ['custom-style'] = 'TOC Heading' })),
    pandoc.RawBlock('openxml', table.concat(paragraphs)),
  }
end

-- LibreOffice's illustration index over the caption sequence, its body the list computed here.
local function odt_list(kind, title)
  local name = kind == 'fig' and 'md2nFigures' or 'md2nTables'
  local heading, entry = 'Illustration_20_Index_20_Heading', 'Illustration_20_Index_20_1'
  local body = {}
  for _, target in ipairs(list_entries(kind)) do
    body[#body + 1] = '<text:p text:style-name="' .. entry .. '">' .. escape_xml(entry_text(target)) .. '</text:p>'
  end
  return {
    pandoc.RawBlock('opendocument', '<text:illustration-index text:name="' .. name .. '">' ..
      '<text:illustration-index-source text:caption-sequence-name="' .. escape_xml(words[kind]) .. '" text:caption-sequence-format="text">' ..
      '<text:index-title-template text:style-name="' .. heading .. '">' .. escape_xml(title) .. '</text:index-title-template>' ..
      '<text:illustration-index-entry-template text:style-name="' .. entry .. '"><text:index-entry-text/>' ..
      '<text:index-entry-tab-stop style:type="right" style:leader-char="."/><text:index-entry-page-number/>' ..
      '</text:illustration-index-entry-template></text:illustration-index-source>' ..
      '<text:index-body><text:index-title text:name="' .. name .. '_Head"><text:p text:style-name="' .. heading .. '">' ..
      escape_xml(title) .. '</text:p></text:index-title>' .. table.concat(body) .. '</text:index-body></text:illustration-index>'),
  }
end

local function text_list(kind, title)
  local blocks = { pandoc.Para({ pandoc.Strong({ pandoc.Str(title) }) }) }
  for _, target in ipairs(list_entries(kind)) do blocks[#blocks + 1] = pandoc.Para({ pandoc.Str(entry_text(target)) }) end
  return { pandoc.Div(blocks, pandoc.Attr('', { 'md2n-list-of-' .. (kind == 'fig' and 'figures' or 'tables') })) }
end

local function wants(meta, key)
  local value = meta[key]
  return value == true or (value ~= nil and pandoc.utils.stringify(value) == 'true')
end

-- The lists asked for in the front matter, where the .docx's table of contents goes: at the top of the body, under
-- the title block, when the front matter gives a title; else after the first level-1 heading, which is then the
-- document's title; else at the top.
local function insert_lists(doc)
  if OWN_LISTS[FORMAT] then return end
  local blocks = {}
  for _, list in ipairs({ { key = 'lof', kind = 'fig' }, { key = 'lot', kind = 'tbl' } }) do
    if wants(doc.meta, list.key) then
      local title = doc.meta[list.key .. 'Title'] and pandoc.utils.stringify(doc.meta[list.key .. 'Title']) or words[list.key]
      local write = (is_docx and docx_list) or (is_odt and odt_list) or text_list
      for _, block in ipairs(write(list.kind, title)) do blocks[#blocks + 1] = block end
      -- Recent Pandoc writers (3.14's .docx, seen 2026-12-17) add a list of their own for `lof`/`lot`, over the
      -- caption styles: the document had each list twice. The key has been answered here, so Pandoc no longer sees it.
      doc.meta[list.key] = nil
    end
  end
  if #blocks == 0 then return end
  local at = 1
  if doc.meta.title == nil then
    for i, block in ipairs(doc.blocks) do
      if block.t == 'Header' and block.level == 1 then
        at = i + 1
        break
      end
    end
  end
  for i, block in ipairs(blocks) do doc.blocks:insert(at + i - 1, block) end
end

local number_filter = {
  Pandoc = function(doc)
    -- The browser converter's first pass writes JSON for its own next step: number on the final pass only.
    if FORMAT == 'json' or FORMAT == 'native' then return nil end
    words = WORDS[document_language(doc.meta)] or WORDS.en
    -- Only when a table of contents is written: Pandoc's .docx writer also keeps the key as a custom document
    -- property, which a document without a table of contents has no reason to carry.
    if (is_docx or is_odt) and PANDOC_WRITER_OPTIONS.table_of_contents and doc.meta['toc-title'] == nil then
      doc.meta['toc-title'] = pandoc.MetaString(words.toc)
    end
    if words.abstract and doc.meta.abstract ~= nil and doc.meta['abstract-title'] == nil then
      doc.meta['abstract-title'] = pandoc.MetaString(words.abstract)
    end
    targets, counters, target_count, missing = {}, { fig = 0, tbl = 0 }, 0, {}
    collect(doc)
    if wants(doc.meta, 'lof') or wants(doc.meta, 'lot') then collect_caption_texts(doc) end
    doc = doc:walk({
      Figure = function(figure)
        local target = targets[select(2, parse_label(figure.identifier)) or '']
        if not target or target.kind ~= 'fig' then return nil end
        prepend_caption(figure.caption.long, target)
        return figure
      end,
      Table = function(tbl)
        local id = tbl.identifier
        local strip
        if not parse_label(id) then id, strip = caption_label(tbl.caption) end
        local target = targets[select(2, parse_label(id)) or '']
        if not target or target.kind ~= 'tbl' then return nil end
        if strip then strip() end
        prepend_caption(tbl.caption.long, target)
        return tbl
      end,
      Div = function(div)
        if not div.classes:includes(FIGURE_CLASS) then return nil end
        return unwrap_figure(div)
      end,
      Cite = cite_references,
    })
    -- A walk of its own, after the captioned diagrams above took their style: a drawing already styled is left alone.
    doc = doc:walk({ RawBlock = function(block) return styled_drawing(block, 'Figure') end })
    insert_lists(doc)
    return doc
  end,
}

return { wrap_filter, number_filter }
