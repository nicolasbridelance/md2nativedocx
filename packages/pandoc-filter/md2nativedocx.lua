-- md2nativedocx.lua — Pandoc Lua filter.
--
-- Converts every ```mermaid code block into a native OOXML/DrawingML fragment
-- (wpg:wgp) via the md2nativedocx core engine, emitted as a
-- pandoc.RawBlock('openxml', ...) (ADR 0002).
--
-- For an ODT output (`-o doc.odt`, ADR 0013) each block becomes a
-- pandoc.RawBlock('opendocument', ...) instead, and the automatic styles it
-- needs are collected into the `md2n-automatic-styles` metadata list, which
-- the derived template (packages/cli/assets/md2nativedocx.opendocument)
-- writes inside office:automatic-styles. Nothing touches the .odt afterwards
-- (AGENTS.md rule 7).
--
-- Security (AGENTS.md):
--   * Rule #4: the core binary is invoked with a FIXED argument array and the
--     diagram text is piped via stdin — never interpolated into a shell string.
--   * Rule #3: the emitted fragment is fully self-contained (no external
--     OOXML relationship); the core guarantees this.
--
-- The path to the core bridge binary is configurable via the PANDOC_FILTER_CORE
-- environment variable. By default it is dist/md2nativedocx-core.mjs, the same
-- script with the core inside, which starts several times faster and exists
-- only in the npm package (scripts/bundle-bridge.mjs); else the sibling bin/
-- script.

local function default_core_bin()
  local here = debug.getinfo(1, 'S').source:match('^@(.*[/\\])') or ''
  local bundled = here .. 'dist/md2nativedocx-core.mjs'
  local file = io.open(bundled, 'r')
  if not file then return here .. 'bin/md2nativedocx-core.mjs' end
  file:close()
  return bundled
end

local core_bin = os.getenv('PANDOC_FILTER_CORE') or default_core_bin()

local is_windows = package.config:sub(1, 1) == '\\'

-- The bridge is always launched through Node, never by its `#!/usr/bin/env node`
-- line. Windows does not read that line (every diagram was dropped there until
-- 2026-09-08), and on Unix it needs the file's executable bit, which an install
-- can lose: claude.ai unpacks the plugin without it, and every diagram failed
-- with "Permission denied" (seen 2026-12-25).
-- `MD2NATIVEDOCX_NODE_BIN` is set by the CLI (convert.mjs) to the Node it runs
-- on, the editor's own in VS Code; a bare `node` only serves a standalone
-- `pandoc --lua-filter` run.
--
-- Paths are quoted, since they may hold spaces: in single quotes for `sh`; on
-- Windows in double quotes, plus one pair around the whole command because
-- `cmd /c` (what io.popen uses there) strips the outermost pair.
local function sh_quote(path)
  return "'" .. path:gsub("'", "'\\''") .. "'"
end

-- `flags` is a fixed string this filter builds itself ('--top-level', or
-- '--odf md2n' .. a counter, and '--cell-width' with a number it formats), never document text.
local function core_command(tmp, flags)
  local extra = flags and (' ' .. flags) or ''
  local node_bin = os.getenv('MD2NATIVEDOCX_NODE_BIN') or 'node'
  if not is_windows then
    return sh_quote(node_bin) .. ' ' .. sh_quote(core_bin) .. ' ' .. sh_quote(tmp) .. extra
  end
  return '""' .. node_bin .. '" "' .. core_bin .. '" "' .. tmp .. '"' .. extra .. '"'
end

-- File-based bridge: write the diagram to a temp file, invoke the core with a
-- fixed argument array (no shell interpolation of the diagram), read the XML.
local function run_core_file(mermaid_text, flags)
  local xml, err
  -- Deliberately not os.tmpname(): a real 2026-09-08 incident found it
  -- crashing pandoc 3.9.0.2 on Windows with an access violation inside its
  -- embedded Lua runtime (HsLua's binding calls the C library's tmpnam(),
  -- which has long-standing, version-dependent Windows quirks — MSVCRT's
  -- tmpnam() can return a drive-root-relative path unwritable without
  -- elevated rights, and this crash suggests worse than that in at least
  -- this Pandoc build). pandoc.system.with_temporary_directory is Pandoc's
  -- own portable primitive for exactly this — correctly scoped to a real
  -- OS temp directory on every platform, and guarantees cleanup (including
  -- on error) without this filter having to track it by hand.
  pandoc.system.with_temporary_directory('md2nativedocx', function(dir)
    local tmp = pandoc.path.join({ dir, 'diagram.mmd' })
    local f = assert(io.open(tmp, 'w'))
    f:write(mermaid_text)
    f:close()

    -- The bridge reads the diagram from the file path given as argv[1] and
    -- writes XML to stdout. We capture stdout via io.popen in read mode; the
    -- only thing interpolated into the shell string is the trusted binary
    -- path and the temp file path (which we control), never the diagram
    -- text.
    local p = io.popen(core_command(tmp, flags), 'r')
    if not p then
      err = 'md2nativedocx: could not start core bridge'
      return
    end
    local out = p:read('*a')
    local ok = p:close()
    if not ok then
      err = 'md2nativedocx: core bridge failed'
      return
    end
    if out == nil or out == '' then
      err = 'md2nativedocx: core bridge returned no output (is Node.js on PATH?)'
      return
    end
    xml = out
  end)
  if not xml then
    return nil, err or 'md2nativedocx: core bridge failed'
  end
  return xml
end

-- The document's writing direction, then its language. A document that declares a right-to-left language
-- (`lang: ar`, `he`, `fa`, `ur`...) and sets no `dir:` gets `dir: rtl`: without it Pandoc's Word writer lays its
-- paragraphs out left to right, and Word aligns Arabic text to the left with its punctuation on the wrong side
-- (checked in Word on 2026-12-16). `dir: ltr` keeps a document left to right. Only the language the document
-- itself declares counts: the CLI's default language (its `lang` option, VS Code's setting) comes here through
-- MD2NATIVEDOCX_LANG and is set only after, when the document has none, so a document in English converted with
-- an Arabic default stays left to right. RTL_LANGUAGES and RTL_SCRIPTS are the lists of
-- packages/cli/src/documentLanguage.mjs, which the browser converter and the live preview use: keep them in step
-- (a test compares them).
local RTL_LANGUAGES = {
  'ar', 'arz', 'ary', 'aeb', 'arq', 'apc', 'acm', 'ajp', 'he', 'iw', 'yi', 'ji', 'fa', 'prs', 'ur', 'ps', 'sd', 'ug',
  'dv', 'ckb', 'syr', 'ks', 'pnb', 'bal', 'mzn', 'glk', 'lrc', 'nqo',
}
local RTL_SCRIPTS = { 'arab', 'hebr', 'syrc', 'thaa', 'nkoo', 'adlm', 'rohg', 'mand', 'samr' }

local function listed(list, value)
  for _, item in ipairs(list) do
    if item == value then return true end
  end
  return false
end

-- Whether a document whose `lang:` is `tag` reads right to left: the tag's script when it names one (`az-Arab`
-- yes, `ar-Latn` no), else its language.
local function right_to_left(tag)
  local subtags = {}
  for subtag in tag:lower():gsub('^%s+', ''):gmatch('[^-_]+') do subtags[#subtags + 1] = subtag end
  local language, second = subtags[1] or '', subtags[2] or ''
  if not (language:match('^%a%a$') or language:match('^%a%a%a$')) then return false end
  if second:match('^%a%a%a%a$') then return listed(RTL_SCRIPTS, second) end
  return listed(RTL_LANGUAGES, language)
end

local direction_filter = {
  Meta = function(meta)
    local changed = false
    if meta.dir == nil and meta.lang ~= nil and right_to_left(pandoc.utils.stringify(meta.lang)) then
      meta.dir = 'rtl'
      changed = true
    end
    -- Validated by the CLI (documentLanguage.mjs): a language tag, nothing else.
    local default_lang = os.getenv('MD2NATIVEDOCX_LANG')
    if meta.lang == nil and default_lang ~= nil and default_lang ~= '' then
      meta.lang = default_lang
      changed = true
    end
    if changed then return meta end
    return nil
  end,
}

-- Filter 1: ```mermaid code blocks -> native OOXML/DrawingML (unchanged
-- behaviour from before this file returned an explicit filter list — see
-- the doc comment on the returned table below for why it now has to be one).
local is_odt = FORMAT == 'odt' or FORMAT == 'opendocument'
local odf_count = 0
local odf_styles = pandoc.List()

-- A flowchart may move to a landscape page only where a section break can go: a block of the document
-- itself, not one in a list, a quote, a table or a div. This pass, run before the diagrams are drawn,
-- marks those blocks; the bridge decides which of them gain from it.
local TOP_LEVEL = 'md2n-top-level'

local top_level_filter = {
  Pandoc = function(doc)
    if FORMAT ~= 'docx' then return nil end
    local blocks = doc.blocks
    for i = 1, #blocks do
      local block = blocks[i]
      if block.t == 'CodeBlock' then
        block.attributes[TOP_LEVEL] = '1'
        blocks[i] = block
      end
    end
    doc.blocks = blocks
    return doc
  end,
}

-- A diagram in a table cell gets the width of its column, not the page's. Pandoc gives a table with column
-- widths (every grid table, a pipe table with a long line) a fixed layout (`w:tblLayout fixed`, seen with
-- 3.14, not with 3.1.3), and Word then clips what is wider than its cell; with 3.1.3, Word widened the
-- column and the table ran past the margin. This pass, run before the diagrams are drawn, writes on each
-- diagram block in such a cell the share of the text width its columns take (nested tables multiply). A
-- cell of a table without widths is left alone. packages/web/src/diagram-blocks.mjs computes the same
-- share: keep the two in step.
local CELL_WIDTH = 'md2n-cell-width'

-- A table in a list item starts at the item's indent, and Pandoc still gives it the width it would have at the margin:
-- in Word it ran past the right margin by that indent. In a .docx, this same pass narrows its columns to the room left,
-- before its cells are measured. Pandoc indents by LIST_INDENT a level and counts the levels afresh in a cell.
-- Twips; the text width comes from the CLI, which knows the page (packages/cli/src/convert.mjs), 6.5 inches without it.
local LIST_INDENT = 720
local CELL_MARGINS = 2 * 108
local TEXT_WIDTH = (tonumber(os.getenv('MD2NATIVEDOCX_TEXT_WIDTH_CX') or '') or 5943600) / 635

-- Column widths by content, in a .docx. A pipe table gets widths in proportion to the dashes of its `|---|` line
-- (TABLE_WIDTH_ARGS in packages/cli/src/convert.mjs): with the same dashes everywhere, which ask for nothing, Word
-- wraps a long cell next to a half empty column. Here a table with equal columns, or without widths, keeps its
-- width (the text width by default), each column with the room its text needs, the longest ones sharing what is left. A table with uneven widths
-- keeps them, except a column too narrow for its longest word, which Word would cut in the middle. A table holding a diagram, a picture, code or another table is left as it is. Widths are estimated for
-- the 11 pt body font. packages/web/src/table-widths.mjs computes the same: keep the two in step.
local NARROW = "^[iljtfI.,;:'|!()%[%] ]$"

local function char_twips(char, code)
  if code >= 0x2E80 then return 220 end
  if char:match(NARROW) then return 76 end
  if char:match('^[mwMW%%@]$') then return 200 end
  if char:match('^%u$') then return 146 end
  return 124
end

-- The widest word and the widest line of one cell, in twips; nil when it holds something other than text.
local function measure_cell(cell)
  local text = {}
  local plain = true
  local function add(value) return function() text[#text + 1] = value end end
  local function add_text(el) text[#text + 1] = el.text end
  local function other() plain = false end
  cell.contents:walk({
    traverse = 'topdown',
    Para = add('\n'), Plain = add('\n'), LineBreak = add('\n'), Space = add(' '), SoftBreak = add(' '),
    Str = add_text, Code = add_text, Math = add_text,
    Note = function(note) return note, false end,
    CodeBlock = other, RawBlock = other, Table = other, Figure = other, Image = other,
  })
  if not plain then return nil end
  local word, line, widest_word, widest_line = 0, 0, 0, 0
  for _, code in utf8.codes(table.concat(text)) do
    local char = utf8.char(code)
    if char == '\n' then
      word, line = 0, 0
    else
      local width = char_twips(char, code)
      line = line + width
      -- Word breaks a line at a space, after a hyphen and between two ideographs.
      word = (char == ' ' and 0) or (code >= 0x2E80 and width) or word + width
      widest_word = math.max(widest_word, word)
      widest_line = math.max(widest_line, line)
      if char == '-' then word = 0 end
    end
  end
  return widest_word, widest_line
end

-- `rows` measured into `words` and `lines`, by column. False when a cell holds something other than text.
local function measure_rows(rows, words, lines, bold)
  local taken = {}
  for _, row in ipairs(rows) do
    local col = 1
    for _, cell in ipairs(row.cells) do
      while (taken[col] or 0) > 0 do col = col + 1 end
      local word, line = measure_cell(cell)
      if not word then return false end
      if cell.col_span == 1 and words[col] then
        words[col] = math.max(words[col], word * bold)
        lines[col] = math.max(lines[col], line * bold)
      end
      for k = col, col + cell.col_span - 1 do taken[k] = cell.row_span end
      col = col + cell.col_span
    end
    for k, left in pairs(taken) do taken[k] = left - 1 end
  end
  return true
end

-- The new widths, shares of `room` (twips), or nil to leave the table alone. `widths` as in mark_rows, `count` columns.
local function content_widths(tbl, widths, count, room)
  if count < 2 then return nil end
  local words, lines, total = {}, {}, 0
  for k = 1, count do
    words[k], lines[k] = 0, 0
    total = total and widths[k] and total + widths[k]
  end
  total = total or 1
  room = room * total
  if not measure_rows(tbl.head.rows, words, lines, 1.08) then return nil end
  for _, body in ipairs(tbl.bodies) do
    if not measure_rows(body.head, words, lines, 1.08) or not measure_rows(body.body, words, lines, 1) then return nil end
  end
  if not measure_rows(tbl.foot.rows, words, lines, 1) then return nil end
  local floors, given = 0, false
  for k = 1, count do
    -- One word never takes more than 40 % of the room: a long URL is cut rather than the other columns.
    words[k] = math.min(words[k] + CELL_MARGINS, 0.4 * room) / room
    lines[k] = math.max((lines[k] + CELL_MARGINS) / room, words[k])
    floors = floors + words[k]
    if widths[k] and widths[1] and math.abs(widths[k] - widths[1]) > 1e-6 then given = true end
  end
  for k = 1, count do
    if not widths[k] then given = false end
    widths[k] = widths[k] and widths[k] / total
  end
  local out = {}
  if given then
    local spare, short = 0, 0
    for k = 1, count do
      spare = spare + math.max(widths[k] - words[k], 0)
      short = short + math.max(words[k] - widths[k], 0)
    end
    if short == 0 or short > spare then return nil end
    for k = 1, count do
      out[k] = widths[k] < words[k] and words[k] or widths[k] - (widths[k] - words[k]) * short / spare
    end
  elseif floors >= 1 then
    for k = 1, count do out[k] = words[k] / floors end
  else
    local wanted = 0
    for k = 1, count do wanted = wanted + lines[k] end
    if wanted <= 1 then
      for k = 1, count do out[k] = lines[k] / wanted end
    else
      -- The height `level` at which columns capped to it fill the room, by bisection.
      local low, high = 0, 1
      for _ = 1, 40 do
        local level, sum = (low + high) / 2, 0
        for k = 1, count do sum = sum + math.min(lines[k], math.max(level, words[k])) end
        if sum > 1 then high = level else low = level end
      end
      for k = 1, count do out[k] = math.min(lines[k], math.max(low, words[k])) end
    end
  end
  for k = 1, count do out[k] = math.floor(out[k] * total * 10000) / 10000 end
  return out
end

local mark_cell_widths

-- What to multiply the column widths of a table by so that it ends at the margin: 1 when it already fits. `widths` as in
-- mark_rows, `depth` the list items around the table, `fraction` as in mark_cell_widths. Never below a tenth of the room.
local function list_table_scale(widths, depth, fraction)
  if FORMAT ~= 'docx' or depth == 0 then return 1 end
  local total = 0
  for _, width in ipairs(widths) do total = total + width end
  if total == 0 then return 1 end
  local room = fraction and math.max(TEXT_WIDTH * fraction - CELL_MARGINS, TEXT_WIDTH * fraction / 10) or TEXT_WIDTH
  return math.min(1, math.max(1 - depth * LIST_INDENT / room, 0.1) / total)
end

-- `rows` of one table section; `widths` the table's column widths (a number, or nil when Pandoc has none),
-- `fraction` the share of the text width the table itself has. A cell spanning rows keeps its columns
-- taken in the rows below, so the next cell lands in the right column.
local function mark_rows(rows, widths, fraction)
  local taken = {}
  for r = 1, #rows do
    local row = rows[r]
    local cells = row.cells
    local col = 1
    for c = 1, #cells do
      local cell = cells[c]
      while (taken[col] or 0) > 0 do col = col + 1 end
      local share = 0
      for k = col, col + cell.col_span - 1 do
        if widths[k] == nil then
          share = nil
          break
        end
        share = share + widths[k]
      end
      if share then cell.contents = mark_cell_widths(cell.contents, fraction * share, 0) end
      for k = col, col + cell.col_span - 1 do taken[k] = cell.row_span end
      col = col + cell.col_span
      cells[c] = cell
    end
    row.cells = cells
    rows[r] = row
    for k, left in pairs(taken) do taken[k] = left - 1 end
  end
  return rows
end

-- `fraction`: the share of the text width the blocks have, nil outside any table with widths; `depth`: the list items
-- around them, in the same cell.
mark_cell_widths = function(blocks, fraction, depth)
  for i = 1, #blocks do
    local block = blocks[i]
    local t = block.t
    if t == 'CodeBlock' then
      -- Outside a table with widths, a share the document wrote itself is removed.
      block.attributes[CELL_WIDTH] = fraction and string.format('%.4f', fraction) or nil
    elseif t == 'Table' then
      local widths = {}
      for k, spec in ipairs(block.colspecs) do widths[k] = spec[2] end
      if FORMAT == 'docx' then
        local room = math.max(TEXT_WIDTH * (fraction or 1) - depth * LIST_INDENT, 1440)
        local fitted = content_widths(block, { table.unpack(widths, 1, #block.colspecs) }, #block.colspecs, room)
        if fitted then
          local colspecs = block.colspecs
          for k, spec in ipairs(colspecs) do colspecs[k] = { spec[1], fitted[k] } end
          block.colspecs = colspecs
          widths = fitted
        end
      end
      local scale = list_table_scale(widths, depth, fraction)
      if scale < 1 then
        local colspecs = block.colspecs
        for k, spec in ipairs(colspecs) do
          if widths[k] then
            widths[k] = widths[k] * scale
            colspecs[k] = { spec[1], widths[k] }
          end
        end
        block.colspecs = colspecs
      end
      local outer = fraction or 1
      local head = block.head
      head.rows = mark_rows(head.rows, widths, outer)
      block.head = head
      local bodies = block.bodies
      for b = 1, #bodies do
        local body = bodies[b]
        body.head = mark_rows(body.head, widths, outer)
        body.body = mark_rows(body.body, widths, outer)
        bodies[b] = body
      end
      block.bodies = bodies
      local foot = block.foot
      foot.rows = mark_rows(foot.rows, widths, outer)
      block.foot = foot
    elseif t == 'BlockQuote' or t == 'Div' or t == 'Figure' then
      block.content = mark_cell_widths(block.content, fraction, depth)
    elseif t == 'BulletList' or t == 'OrderedList' then
      local items = block.content
      for k = 1, #items do items[k] = mark_cell_widths(items[k], fraction, depth + 1) end
      block.content = items
    elseif t == 'DefinitionList' then
      local items = block.content
      for k = 1, #items do
        local item = items[k]
        local definitions = item[2]
        for d = 1, #definitions do definitions[d] = mark_cell_widths(definitions[d], fraction, depth) end
        item[2] = definitions
        items[k] = item
      end
      block.content = items
    end
    blocks[i] = block
  end
  return blocks
end

local cell_width_filter = {
  Pandoc = function(doc)
    doc.blocks = mark_cell_widths(doc.blocks, nil, 0)
    return doc
  end,
}

-- The core bridge's flags for one diagram block: fixed strings and a number this filter formatted itself
-- (checked again here, since an attribute could also come from the document), never document text.
local function core_flags(el, base)
  local width = el.attributes[CELL_WIDTH]
  if width and width:match('^%d+%.%d+$') then
    return (base and (base .. ' ') or '') .. '--cell-width ' .. width
  end
  return base
end

-- The browser converter (packages/web/src/diagram-blocks.mjs) applies the same block selection and the
-- same @startuml rule on Pandoc's JSON AST: keep the two in step.
local diagram_count = 0

local mermaid_filter = {
  CodeBlock = function(el)
    local lang = el.classes[1]
    if lang ~= 'mermaid' and lang ~= 'plantuml' and lang ~= 'puml' then return nil end
    -- Marks which diagram the warnings that follow on stderr belong to (the bridge inherits this stderr and
    -- writes after it). `convert()` reads the marker to attribute each warning to its block, then drops it.
    -- Only a counter and the fence's own language name, never document text.
    diagram_count = diagram_count + 1
    io.stderr:write('md2nativedocx-diagram: ' .. diagram_count .. ' ' .. lang .. '\n')
    io.stderr:flush()
    local source = el.text
    -- A ```plantuml block may leave out @startuml/@enduml (GitLab, Kroki accept that); core recognises
    -- PlantUML by that header, so add it.
    if lang ~= 'mermaid' and not source:match('^%s*@start') then
      source = '@startuml\n' .. source .. '\n@enduml'
    end
    if is_odt then
      odf_count = odf_count + 1
      local out, err = run_core_file(source, core_flags(el, '--odf md2n' .. odf_count))
      if not out then
        io.stderr:write(err .. '\n')
        return nil
      end
      local ok, result = pcall(pandoc.json.decode, out, false)
      if not ok or type(result) ~= 'table' or type(result.fragment) ~= 'string' then
        io.stderr:write('md2nativedocx: core bridge returned unreadable ODF output\n')
        return nil
      end
      for _, style in ipairs(result.automaticStyles or {}) do
        odf_styles:insert(pandoc.MetaInlines({ pandoc.RawInline('opendocument', style) }))
      end
      return pandoc.RawBlock('opendocument', result.fragment)
    end
    local xml, err = run_core_file(source, core_flags(el, el.attributes[TOP_LEVEL] == '1' and '--top-level' or nil))
    if not xml then
      io.stderr:write(err .. '\n')
      return nil
    end
    return pandoc.RawBlock('openxml', xml)
  end,
}

-- Filter 1b: hand the diagram styles collected above to the template. A
-- separate table, run after filter 1, for the reason given at the end of
-- this file.
local odf_styles_filter = {
  Pandoc = function(doc)
    if is_odt and #odf_styles > 0 then
      doc.meta['md2n-automatic-styles'] = pandoc.MetaList(odf_styles)
    end
    return doc
  end,
}

-- Filter 2: landscape section for a title+table pair (spec §1.9/§2.3,
-- "Lot 5"). Off by default (spec's own default) — MD2NATIVEDOCX_LANDSCAPE_TABLES
-- is set by md2nativedocx.mjs from `md2nativedocx.layout.landscapeTables`.
--
-- ADR 0005 (spike) findings this implements:
--   * The paragraph inserted before the Header must carry the CLOSING
--     (i.e. current/portrait) section's page settings, the one inserted
--     after the Table must carry the OPENING (landscape) section's settings
--     — the reverse of a naive "toggle before the Header" reading, because a
--     <w:sectPr> in a paragraph's pPr describes the section that ends there,
--     not the one that starts.
--   * This filter deliberately does NOT try to merge adjacent Header->Table
--     pairs, or special-case one being the last content in the document —
--     both produce an empty section (an extra blank page) if left as
--     independent open/close pairs. Fixing that requires knowing whether a
--     given <w:sectPr>-only paragraph ends up with real content on both
--     sides of it in the FINAL document, which this per-match, single-pass
--     block filter cannot see (Pandoc's own body-level closing <w:sectPr>
--     is a writer/reference-doc artifact, not a node in doc.blocks either).
--     That cleanup is done afterwards, on the generated document.xml, by
--     `collapseAdjacentSectionBreaks`/`collapseTrailingLandscapeSection` in
--     packages/cli/src/postprocess.mjs.
--
-- Detection is a direct, single-block lookahead (Header immediately followed
-- by Table) — a Header separated from its Table by some other block (e.g. an
-- intervening paragraph) is deliberately not matched, same scope limitation
-- flagged in ADR 0005 ("non couvert par ce spike").
local landscape_enabled = os.getenv('MD2NATIVEDOCX_LANDSCAPE_TABLES') == '1' and FORMAT == 'docx'

local function env_twips(name, fallback)
  local raw = os.getenv(name)
  local n = raw and tonumber(raw)
  return n or fallback
end

-- Fallbacks mirror referenceDocBuilder.mjs's own A4-portrait/"normal"-margin
-- defaults, in case this filter ever runs without md2nativedocx.mjs setting
-- these (e.g. a standalone `pandoc --lua-filter` invocation) — should never
-- happen in practice since MD2NATIVEDOCX_LANDSCAPE_TABLES and these geometry
-- vars are always set together by the CLI.
local PAGE_W = env_twips('MD2NATIVEDOCX_PAGE_W_TWIPS', 11906)
local PAGE_H = env_twips('MD2NATIVEDOCX_PAGE_H_TWIPS', 16838)
local MARGIN_TOP = env_twips('MD2NATIVEDOCX_MARGIN_TOP_TWIPS', 1440)
local MARGIN_RIGHT = env_twips('MD2NATIVEDOCX_MARGIN_RIGHT_TWIPS', 1440)
local MARGIN_BOTTOM = env_twips('MD2NATIVEDOCX_MARGIN_BOTTOM_TWIPS', 1440)
local MARGIN_LEFT = env_twips('MD2NATIVEDOCX_MARGIN_LEFT_TWIPS', 1440)

local function sectpr_paragraph(w, h, orient_attr)
  return '<w:p><w:pPr><w:sectPr><w:pgSz w:w="' .. w .. '" w:h="' .. h .. '"' .. orient_attr .. '/>' ..
    '<w:pgMar w:top="' .. MARGIN_TOP .. '" w:right="' .. MARGIN_RIGHT .. '" w:bottom="' .. MARGIN_BOTTOM ..
    '" w:left="' .. MARGIN_LEFT .. '" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:pPr></w:p>'
end

-- Closes the section in effect before the table (the document's normal page
-- setup — whatever md2nativedocx.mjs resolved from Lot 1 settings, or A4
-- portrait by default): unchanged orientation, no `w:orient` attribute.
local CURRENT_SECTPR = sectpr_paragraph(PAGE_W, PAGE_H, '')
-- Closes the table's own section: same page, rotated 90 degrees.
local LANDSCAPE_SECTPR = sectpr_paragraph(PAGE_H, PAGE_W, ' w:orient="landscape"')

local landscape_table_filter = {
  Pandoc = function(doc)
    if not landscape_enabled then return doc end
    local blocks = doc.blocks
    local out = pandoc.List()
    local i = 1
    while i <= #blocks do
      local b = blocks[i]
      local next_b = blocks[i + 1]
      if b.t == 'Header' and next_b and next_b.t == 'Table' then
        out:insert(pandoc.RawBlock('openxml', CURRENT_SECTPR))
        out:insert(b)
        out:insert(next_b)
        out:insert(pandoc.RawBlock('openxml', LANDSCAPE_SECTPR))
        i = i + 2
      else
        out:insert(b)
        i = i + 1
      end
    end
    doc.blocks = out
    return doc
  end,
}

-- Filter 3: a landscape section around the flowcharts the bridge marked (option off by default; the bridge
-- only marks a diagram that a landscape page makes readable). The section takes the headings before the
-- diagram and one short lead-in paragraph with it, so none is left alone on the portrait page. Diagrams
-- with only headings and short paragraphs between them share a section: apart, that text would sit alone on
-- a page. Same sectPr pair as the tables above; postprocess.mjs removes the empty sections two adjacent
-- pairs, or one at either end of the document, would leave.
local LANDSCAPE_MARKER = '<!--md2n-landscape-->'
-- About three lines of body text across a landscape page: the room referenceDocBuilder.mjs keeps for them.
local SHORT_TEXT = 300

local function is_landscape_diagram(block)
  return block.t == 'RawBlock' and block.format == 'openxml' and block.text:sub(1, #LANDSCAPE_MARKER) == LANDSCAPE_MARKER
end

-- A diagram's caption paragraph, as crossrefs.lua writes it: it goes in the diagram's section.
local function is_diagram_caption(block)
  return block ~= nil and block.t == 'Div' and block.attributes['md2n-caption'] == '1'
end

local function text_length(block)
  return utf8.len(pandoc.utils.stringify(block)) or math.huge
end

-- The first block of the section around the diagram at `i`, never before `lowest`.
local function section_start(blocks, i, lowest)
  local first = i
  local lead = blocks[first - 1]
  if first > lowest and lead and lead.t == 'Para' and text_length(lead) <= SHORT_TEXT then
    first = first - 1
  end
  while first > lowest and blocks[first - 1].t == 'Header' do
    first = first - 1
  end
  return first
end

-- Whether the blocks strictly between two diagrams are little enough to stay on the landscape pages.
local function little_text_between(blocks, a, b)
  local length = 0
  for i = a + 1, b - 1 do
    if blocks[i].t ~= 'Header' and blocks[i].t ~= 'Para' then return false end
    length = length + text_length(blocks[i])
  end
  return length <= SHORT_TEXT
end

local landscape_diagram_filter = {
  Pandoc = function(doc)
    local blocks = doc.blocks
    -- Each diagram's first block, and its last: its caption when it has one.
    local diagrams, ends = {}, {}
    for i = 1, #blocks do
      if is_landscape_diagram(blocks[i]) then
        diagrams[#diagrams + 1] = i
        ends[#ends + 1] = is_diagram_caption(blocks[i + 1]) and i + 1 or i
        blocks[i] = pandoc.RawBlock('openxml', blocks[i].text:sub(#LANDSCAPE_MARKER + 1))
      end
    end
    if #diagrams == 0 then return nil end

    local opens, closes = {}, {}
    local previous_end = 0
    local k = 1
    while k <= #diagrams do
      local first = section_start(blocks, diagrams[k], previous_end + 1)
      while diagrams[k + 1] and little_text_between(blocks, ends[k], diagrams[k + 1]) do
        k = k + 1
      end
      previous_end = ends[k]
      opens[first] = true
      closes[previous_end] = true
      k = k + 1
    end

    local out = pandoc.List()
    for i = 1, #blocks do
      if opens[i] then out:insert(pandoc.RawBlock('openxml', CURRENT_SECTPR)) end
      out:insert(blocks[i])
      if closes[i] then out:insert(pandoc.RawBlock('openxml', LANDSCAPE_SECTPR)) end
    end
    doc.blocks = out
    return doc
  end,
}

-- Callouts (`> [!NOTE]`, Quarto and Obsidian callouts) live in their own filter, callouts.lua, which the
-- browser converter runs as is in pandoc.wasm: it needs no system command, unlike the diagrams. Run after
-- the ODF styles above, to whose list it adds its own; those of a .docx's list items, its first pass, become tables
-- before the widths are measured.
local filter_dir = debug.getinfo(1, 'S').source:match('^@(.*[/\\])') or ''
local callout_filters = dofile(filter_dir .. 'callouts.lua')
-- Numbered captions and cross-references, crossrefs.lua, also run as is by the browser converter. Its first
-- pass wraps a captioned diagram block before the diagrams are drawn (after the top-level marking, which the
-- wrapped block keeps); its second numbers and unwraps it, back at the top level, before the landscape sections.
local crossref_filters = dofile(filter_dir .. 'crossrefs.lua')
-- CriticMarkup, criticmarkup.lua, also run as is by the browser converter. Its first pass turns the marked
-- delimiters into revision and comment spans before anything else reads the text (and puts them back in
-- code, so no diagram source ever holds one); its second, last, writes them for formats Pandoc does not.
local critic_filters = dofile(filter_dir .. 'criticmarkup.lua')
-- Citations and the bibliography, citations.lua, also run as is by the browser converter: Pandoc's citeproc,
-- with what it may read limited under the sandbox. After the references are numbered, so that `@fig:x` is no
-- longer a citation when citeproc looks for its key.
local citation_filters = dofile(filter_dir .. 'citations.lua')
-- Equations written in a ```math or ```latex block, equations.lua, also run as is by the browser converter. Right
-- after CriticMarkup has put its marks back in code.
local equation_filters = dofile(filter_dir .. 'equations.lua')
-- `\newpage` as a page break, pagebreaks.lua, also run as is by the browser converter.
local page_break_filters = dofile(filter_dir .. 'pagebreaks.lua')
-- The language and the start of each code block, and what is inside a list item or a quotation, codeblocks.lua, also run as is by the browser converter. Last, once
-- every diagram is drawn and the passes that look at neighbouring blocks are done. Nothing outside a .docx.
local code_filters = dofile(filter_dir .. 'codeblocks.lua')

-- Header, footer and title page (ADR 0021 part B). The CLI reads `headertext`, `footertext`, `page-numbering`
-- and `titlepage` before Pandoc runs and puts the header and footer in the reference document; here, in a .docx
-- or a .odt, the keys are taken out of the metadata, or Pandoc would also keep each as a custom document property.
-- `titlepage: true` (Eisvogel's sense) puts the title block alone on page 1: a page break opens the body, before
-- the table of contents, which postprocess.mjs places after it (`titleBlockEnd`). An empty paragraph of 1 pt that
-- starts page 2, rather than a break at the end of page 1, so page 1 keeps nothing but the title block. Only in a
-- .docx for now, and only with a title.
local HEADER_FOOTER_KEYS = { 'headertext', 'footertext', 'page-numbering', 'titlepage' }
-- The same text as TITLE_PAGE_BREAK_XML in packages/cli/src/headerFooter.mjs, which the browser converter writes.
local TITLE_PAGE_BREAK = '<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>'

local title_page_filter = {
  Pandoc = function(doc)
    if FORMAT ~= 'docx' and not is_odt then return nil end
    local title_page = doc.meta.titlepage
    title_page = title_page == true or (title_page ~= nil and pandoc.utils.stringify(title_page) == 'true')
    for _, key in ipairs(HEADER_FOOTER_KEYS) do doc.meta[key] = nil end
    if title_page and FORMAT == 'docx' and doc.meta.title ~= nil then
      doc.blocks:insert(1, pandoc.RawBlock('openxml', TITLE_PAGE_BREAK))
    end
    return doc
  end,
}

-- Pandoc runs each table in this list as its own filter pass, in order. This
-- has to be explicit (rather than the implicit single-filter table Pandoc
-- builds from top-level global functions) because a `Pandoc(doc)` function
-- present in the SAME filter table as element handlers like `CodeBlock`
-- would make Pandoc ignore those element handlers entirely — two separate
-- tables keep the mermaid conversion above completely unaffected.
return {
  direction_filter, critic_filters[1], equation_filters[1], top_level_filter, callout_filters[1], cell_width_filter, crossref_filters[1], mermaid_filter, odf_styles_filter, callout_filters[2],
  crossref_filters[2], citation_filters[1], landscape_diagram_filter, landscape_table_filter, critic_filters[2],
  title_page_filter, page_break_filters[1], code_filters[1], code_filters[2],
}
