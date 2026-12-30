-- callouts.lua — Pandoc Lua filter for callouts (TODO.md §5.1).
--
-- GitHub alerts (`> [!NOTE]`), Obsidian callouts (`> [!info] Title`, foldable `+`/`-`), Quarto callouts
-- (`::: {.callout-tip title="…"}`) and plain fenced divs (`::: warning`) become a one-column table: a header
-- row with the title, a row with the content. A table, not bordered paragraphs, because Word draws a
-- paragraph border at the paragraph's own indent, so a list or a code block inside a callout would break its
-- box. In a .docx the table takes the reference document's table style (`Callout Note`… in
-- packages/cli/reference-docx-src/word/styles.xml), restyled from Word's Table Design tab; the header row
-- makes the title a table header for Word's accessibility checker. In a .odt (no table style to rely on) the
-- cell styles are automatic styles, added to the `md2n-automatic-styles` list the derived template writes
-- (the diagrams' list, packages/cli/assets/md2nativedocx.opendocument). In HTML, the form "Copy for Word" puts
-- on the clipboard, the same table with its colours as inline styles, which Word keeps when it pastes. Other
-- formats: unchanged.
--
-- One filter for every channel: md2nativedocx.lua runs it in the CLI (and so the VS Code extension and the
-- MCP server), and the browser converter hands this very file to pandoc.wasm (packages/web/src/engine.mjs):
-- it needs no system command, unlike the diagrams.
--
-- Security (AGENTS.md rule 2): document text, title included, only ever goes through Pandoc's writer. The raw
-- XML here is fixed text; the family in a style name is one of five constants, found by a table lookup,
-- never the keyword as written.

local is_odt = FORMAT == 'odt' or FORMAT == 'opendocument'
-- HTML: "Copy for Word" (packages/web/src/clipboard-document.mjs), pasted by Word, which keeps a table's cell
-- colours and borders from inline styles.
local is_pptx = FORMAT == 'pptx'
local is_html = FORMAT == 'html' or FORMAT == 'html5' or FORMAT == 'html4'
local odf_styles = pandoc.List()

local CALLOUT_FAMILY = {
  note = 'note', info = 'note', todo = 'note', abstract = 'note', summary = 'note', tldr = 'note',
  quote = 'note', cite = 'note',
  tip = 'tip', hint = 'tip', success = 'tip', check = 'tip', done = 'tip',
  important = 'important', question = 'important', help = 'important', faq = 'important', example = 'important',
  warning = 'warning', attention = 'warning',
  caution = 'caution', danger = 'caution', error = 'caution', failure = 'caution', fail = 'caution',
  missing = 'caution', bug = 'caution',
}

-- The default title of GitHub's five kinds, in the document's language (Pandoc's `lang`, else English). Other
-- keywords are titled with the keyword itself, capitalised, as Obsidian does.
local CALLOUT_TITLES = {
  en = { note = 'Note', tip = 'Tip', important = 'Important', warning = 'Warning', caution = 'Caution' },
  fr = { note = 'Remarque', tip = 'Conseil', important = 'Important', warning = 'Avertissement', caution = 'Attention' },
  de = { note = 'Hinweis', tip = 'Tipp', important = 'Wichtig', warning = 'Warnung', caution = 'Vorsicht' },
  es = { note = 'Nota', tip = 'Consejo', important = 'Importante', warning = 'Advertencia', caution = 'Precaución' },
  ru = { note = 'Примечание', tip = 'Совет', important = 'Важно', warning = 'Предупреждение', caution = 'Осторожно' },
  zh = { note = '注意', tip = '提示', important = '重要', warning = '警告', caution = '小心' },
}

local CALLOUT_STYLE_SUFFIX = { note = 'Note', tip = 'Tip', important = 'Important', warning = 'Warning', caution = 'Caution' }

-- ODF colours, the same as the .docx table styles: rule, header fill, body fill.
local CALLOUT_ODF_COLOURS = {
  note = { '#1F5FAD', '#DCE8F7', '#F0F5FC' },
  tip = { '#25703A', '#DDF0E1', '#F1F8F2' },
  important = { '#6B3FA0', '#E9E0F5', '#F6F2FB' },
  warning = { '#8A5A00', '#F8EBCB', '#FCF7EA' },
  caution = { '#B3261E', '#F8DEDC', '#FCF1F0' },
}

-- How a callout's raw blocks are told apart from any other raw block: by their fixed text.
local CALLOUT_START_DOCX = '<w:tbl><w:tblPr><w:tblStyle w:val="Callout'
local CALLOUT_END_DOCX = '</w:tc></w:tr></w:tbl>'
local CALLOUT_END_ODF = '</table:table-cell></table:table-row></table:table>'

local callout_count = 0
local callout_odf_families = {}
local callout_odf_shared = false

local function callout_docx_open(family)
  return CALLOUT_START_DOCX .. CALLOUT_STYLE_SUFFIX[family] .. '"/>' ..
    '<w:tblW w:w="5000" w:type="pct"/><w:tblLook w:val="0020" w:firstRow="1" w:lastRow="0" w:firstColumn="0" ' ..
    'w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr><w:tblGrid><w:gridCol w:w="9026"/></w:tblGrid>' ..
    '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr><w:tc><w:tcPr><w:tcW w:w="5000" w:type="pct"/></w:tcPr>'
end

-- The HTML table: a rule on the left, the title row and the body row filled, as the .docx table styles draw it.
-- Fixed text and colours from the constant table above.
-- How a callout's raw HTML blocks are told apart, as for the .docx above.
local CALLOUT_START_HTML = '<table style="border-collapse:collapse;width:100%"><tr>'
local CALLOUT_END_HTML = '</td></tr></table>'

-- The rule is on each cell: Word reads a pasted table's borders from its cells.
local function callout_html_cell(family, fill)
  return '<td style="border:none;border-left:3pt solid ' .. CALLOUT_ODF_COLOURS[family][1] .. ';background:' ..
    CALLOUT_ODF_COLOURS[family][fill] .. ';padding:3pt 6pt">'
end

local function callout_html_open(family)
  return CALLOUT_START_HTML .. callout_html_cell(family, 2)
end

local function callout_html_middle(family)
  return '</td></tr><tr>' .. callout_html_cell(family, 3)
end

local CALLOUT_DOCX_MIDDLE = '</w:tc></w:tr><w:tr><w:tc><w:tcPr><w:tcW w:w="5000" w:type="pct"/></w:tcPr>'

local function callout_odf_open(family, n)
  local name = 'md2nCallout' .. CALLOUT_STYLE_SUFFIX[family]
  return '<table:table table:name="Callout' .. n .. '" table:style-name="md2nCalloutTable">' ..
    '<table:table-column table:style-name="md2nCalloutColumn"/><table:table-header-rows><table:table-row>' ..
    '<table:table-cell table:style-name="' .. name .. 'Head" office:value-type="string">'
end

local function callout_odf_middle(family)
  return '</table:table-cell></table:table-row></table:table-header-rows><table:table-row>' ..
    '<table:table-cell table:style-name="md2nCallout' .. CALLOUT_STYLE_SUFFIX[family] .. 'Body" office:value-type="string">'
end

-- The automatic styles one family needs in a .odt, plus the shared table and column styles.
local function callout_odf_styles(family)
  local name = 'md2nCallout' .. CALLOUT_STYLE_SUFFIX[family]
  local rule, head, body = table.unpack(CALLOUT_ODF_COLOURS[family])
  local function cell(suffix, fill, vertical)
    return '<style:style style:name="' .. name .. suffix .. '" style:family="table-cell"><style:table-cell-properties ' ..
      'fo:background-color="' .. fill .. '" fo:border-left="1.5pt solid ' .. rule .. '" fo:border-right="none" ' ..
      'fo:border-top="none" fo:border-bottom="none" fo:padding-left="0.3cm" fo:padding-right="0.3cm" ' ..
      'fo:padding-top="' .. vertical .. '" fo:padding-bottom="' .. vertical .. '"/></style:style>'
  end
  return {
    cell('Head', head, '0.1cm'),
    cell('Body', body, '0cm'),
    '<style:style style:name="' .. name .. 'Title" style:family="text"><style:text-properties fo:color="' .. rule ..
      '" fo:font-weight="bold" style:font-weight-asian="bold" style:font-weight-complex="bold"/></style:style>',
  }
end

local CALLOUT_ODF_SHARED = {
  '<style:style style:name="md2nCalloutTable" style:family="table"><style:table-properties style:width="17cm" ' ..
    'style:rel-width="100%" table:align="margins" fo:margin-top="0.25cm" fo:margin-bottom="0.25cm"/></style:style>',
  '<style:style style:name="md2nCalloutColumn" style:family="table-column"><style:table-column-properties ' ..
    'style:rel-column-width="65535*"/></style:style>',
}

-- `[!NOTE]`, `[!tip]-`: the keyword's family, or nil.
local function marker_family(inline)
  if not inline or inline.t ~= 'Str' then return nil end
  local keyword = inline.text:match('^%[!([%a%-]+)%][+-]?$')
  if not keyword then return nil end
  keyword = keyword:lower()
  local family = CALLOUT_FAMILY[keyword]
  if not family then return nil end
  return family, keyword
end

local function default_title(family, keyword, lang)
  if keyword == family then
    local titles = CALLOUT_TITLES[lang] or CALLOUT_TITLES.en
    return pandoc.Inlines({ pandoc.Str(titles[family]) })
  end
  return pandoc.Inlines({ pandoc.Str(keyword:sub(1, 1):upper() .. keyword:sub(2)) })
end

-- A blockquote opening with a marker: its family, keyword, title inlines (nil when none) and body blocks.
local function quote_callout(quote)
  local first = quote.content[1]
  if not first or (first.t ~= 'Para' and first.t ~= 'Plain') then return nil end
  local inlines = first.content
  local family, keyword = marker_family(inlines[1])
  if not family then return nil end
  local title = pandoc.Inlines({})
  local i = 2
  while i <= #inlines and inlines[i].t ~= 'SoftBreak' and inlines[i].t ~= 'LineBreak' do
    title:insert(inlines[i])
    i = i + 1
  end
  while #title > 0 and title[1].t == 'Space' do title:remove(1) end
  while #title > 0 and title[#title].t == 'Space' do title:remove(#title) end
  local rest = pandoc.Inlines({})
  for j = i + 1, #inlines do rest:insert(inlines[j]) end
  local body = pandoc.Blocks({})
  if #rest > 0 then body:insert(pandoc.Para(rest)) end
  for j = 2, #quote.content do body:insert(quote.content[j]) end
  return family, keyword, (#title > 0 and title or nil), body
end

-- A div with a callout class (`callout-note`, or `note` as Pandoc's GFM reader and fenced divs write it):
-- its family, keyword, title inlines (from `title=`, a leading `title` div, or a leading heading) and body.
local function div_callout(div)
  local family, keyword
  for _, class in ipairs(div.classes) do
    local k = class:lower():match('^callout%-([%a]+)$') or class:lower()
    if CALLOUT_FAMILY[k] then
      family, keyword = CALLOUT_FAMILY[k], k
      break
    end
  end
  if not family then return nil end
  local body = pandoc.Blocks({})
  for _, block in ipairs(div.content) do body:insert(block) end
  local title
  if div.attributes.title and div.attributes.title ~= '' then
    title = pandoc.Inlines({ pandoc.Str(div.attributes.title) })
  elseif body[1] and body[1].t == 'Div' and body[1].classes:includes('title') then
    title = pandoc.utils.blocks_to_inlines(body[1].content)
    body:remove(1)
  elseif body[1] and body[1].t == 'Header' then
    title = body[1].content
    body:remove(1)
  end
  return family, keyword, title, body
end

local function ends_without_paragraph(blocks)
  local last = blocks[#blocks]
  if not last then return true end
  if last.t == 'Table' then return true end
  return last.t == 'RawBlock' and last.text:sub(-#CALLOUT_END_DOCX) == CALLOUT_END_DOCX
end

local function callout_blocks(family, keyword, title, body, lang)
  title = title or default_title(family, keyword, lang)
  callout_count = callout_count + 1
  local out = pandoc.Blocks({})
  if is_odt then
    local function add_styles(styles)
      for _, style in ipairs(styles) do odf_styles:insert(pandoc.MetaInlines({ pandoc.RawInline('opendocument', style) })) end
    end
    if not callout_odf_shared then
      callout_odf_shared = true
      add_styles(CALLOUT_ODF_SHARED)
    end
    if not callout_odf_families[family] then
      callout_odf_families[family] = true
      add_styles(callout_odf_styles(family))
    end
    local styled = pandoc.Inlines({ pandoc.RawInline('opendocument', '<text:span text:style-name="md2nCallout' .. CALLOUT_STYLE_SUFFIX[family] .. 'Title">') })
    styled:extend(title)
    styled:insert(pandoc.RawInline('opendocument', '</text:span>'))
    out:insert(pandoc.RawBlock('opendocument', callout_odf_open(family, callout_count)))
    out:insert(pandoc.Para(styled))
    out:insert(pandoc.RawBlock('opendocument', callout_odf_middle(family)))
    out:extend(body)
    out:insert(pandoc.RawBlock('opendocument', CALLOUT_END_ODF))
    return out
  end
  if is_pptx then
    -- The slide layout (packages/cli/src/deck/slideLayout.mjs) keeps the title with the text under it.
    out:insert(pandoc.Div(pandoc.Blocks({ pandoc.Para({ pandoc.Strong(title) }) }) .. body, pandoc.Attr('', { 'md2n-callout' })))
    return out
  end
  if is_html then
    out:insert(pandoc.RawBlock('html', callout_html_open(family)))
    out:insert(pandoc.Para({ pandoc.Strong(title) }))
    out:insert(pandoc.RawBlock('html', callout_html_middle(family)))
    out:extend(body)
    out:insert(pandoc.RawBlock('html', CALLOUT_END_HTML))
    return out
  end
  out:insert(pandoc.RawBlock('openxml', callout_docx_open(family)))
  out:insert(pandoc.Div({ pandoc.Para(title) }, pandoc.Attr('', {}, { { 'custom-style', 'Callout Title' } })))
  out:insert(pandoc.RawBlock('openxml', CALLOUT_DOCX_MIDDLE))
  out:extend(body)
  -- A table cell must end with a paragraph (ECMA-376 §17.4.66): Word refuses the file otherwise.
  if ends_without_paragraph(body) then out:insert(pandoc.RawBlock('openxml', '<w:p/>')) end
  out:insert(pandoc.RawBlock('openxml', CALLOUT_END_DOCX))
  return out
end

local function document_language(meta)
  local lang = meta.lang and pandoc.utils.stringify(meta.lang) or ''
  return (lang:match('^(%a+)') or 'en'):lower()
end

-- Word draws two tables with nothing between them as one: an empty paragraph keeps a callout apart from a
-- table or a callout right after it.
-- Word pastes HTML tables the same way, so "Copy for Word" gets the empty paragraph too.
local function separate_callouts(blocks)
  local format, start_text, end_text = 'openxml', CALLOUT_START_DOCX, CALLOUT_END_DOCX
  if is_html then format, start_text, end_text = 'html', CALLOUT_START_HTML, CALLOUT_END_HTML end
  local out = pandoc.Blocks({})
  for i, block in ipairs(blocks) do
    out:insert(block)
    local next_block = blocks[i + 1]
    if block.t == 'RawBlock' and block.format == format and block.text:sub(-#end_text) == end_text and next_block
      and (next_block.t == 'Table' or (next_block.t == 'RawBlock' and next_block.text:sub(1, #start_text) == start_text)) then
      -- Pandoc writes no empty HTML paragraph: Word's own form for one.
      out:insert(is_html and pandoc.RawBlock('html', '<p class=MsoNormal>&nbsp;</p>') or pandoc.RawBlock('openxml', '<w:p/>'))
    end
  end
  return out
end

local callout_filter = {
  Pandoc = function(doc)
    if FORMAT ~= 'docx' and not is_odt and not is_html and not is_pptx then return nil end
    callout_count = 0
    local lang = document_language(doc.meta)
    doc = doc:walk({
      BlockQuote = function(quote)
        local family, keyword, title, body = quote_callout(quote)
        if not family then return nil end
        return callout_blocks(family, keyword, title, body, lang)
      end,
      Div = function(div)
        local family, keyword, title, body = div_callout(div)
        if not family then return nil end
        return callout_blocks(family, keyword, title, body, lang)
      end,
    })
    if not is_odt and not is_pptx then doc = doc:walk({ Blocks = separate_callouts }) end
    if #odf_styles > 0 then
      local styles = doc.meta['md2n-automatic-styles']
      local list = styles and pandoc.MetaList(styles) or pandoc.MetaList({})
      list:extend(odf_styles)
      doc.meta['md2n-automatic-styles'] = list
    end
    return doc
  end,
}

-- In a .docx, a callout inside a list item is one of Pandoc's own tables, in the same table style, not raw XML: Pandoc
-- then indents it with its item and no longer indents the text inside it a second time. Run before the pass that
-- narrows the tables of a list item and measures the drawings in their cells (md2nativedocx.lua's cell_width_filter),
-- so it is one more table for that pass. The browser converter does that pass on the JSON AST, and so runs this file
-- on it first, with `json` as the format. Pandoc 3.1.3 ignores a table's `custom-style`: before 3.14, the version this
-- was checked with, the callout stays at the margin.
local list_callouts = (FORMAT == 'docx' or FORMAT == 'json') and PANDOC_VERSION >= pandoc.types.Version('3.14')

local function callout_table(family, keyword, title, body, lang)
  local heading = pandoc.Div({ pandoc.Para(title or default_title(family, keyword, lang)) }, pandoc.Attr('', {}, { { 'custom-style', 'Callout Title' } }))
  local tbl = pandoc.Table(
    { long = {} },
    { { pandoc.AlignDefault, 1 } },
    pandoc.TableHead({ pandoc.Row({ pandoc.Cell({ heading }) }) }),
    { { attr = pandoc.Attr(), row_head_columns = 0, head = {}, body = { pandoc.Row({ pandoc.Cell(body) }) } } },
    pandoc.TableFoot()
  )
  tbl.attr = pandoc.Attr('', {}, { { 'custom-style', 'Callout ' .. CALLOUT_STYLE_SUFFIX[family] } })
  return tbl
end

local list_callout_filter = {
  Pandoc = function(doc)
    if not list_callouts then return nil end
    local lang = document_language(doc.meta)
    local in_list = {
      BlockQuote = function(quote)
        local family, keyword, title, body = quote_callout(quote)
        if family then return callout_table(family, keyword, title, body, lang) end
      end,
      Div = function(div)
        local family, keyword, title, body = div_callout(div)
        if family then return callout_table(family, keyword, title, body, lang) end
      end,
    }
    local function within(list) return list:walk(in_list) end
    return doc:walk({ BulletList = within, OrderedList = within })
  end,
}

-- md2nativedocx.lua takes these by their place.
return { list_callout_filter, callout_filter }
