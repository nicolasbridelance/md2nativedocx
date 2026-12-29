-- codeblocks.lua — Pandoc Lua filter that keeps, in a .docx, what Word has no place for: where each code block starts,
-- its language, and which list item or quotation a block belongs to when Word's own numbering and styles do not say it.
--
-- Pandoc colours a block from its language, then forgets it; and it reads two code blocks in a row, two paragraphs of
-- one style, as a single one. Each block is put in a hidden bookmark (its name starts with `_`, as Word's own `_Toc` and
-- `_Ref` do) that says both. Nothing shows in Word, and the bookmark follows the code when it is edited or moved.
-- Read back by packages/cli/src/word/word-code.mjs: the form of the name is written there too, keep the two in step.
--
--   _md2nCode_<8 hexadecimal digits>[_<language>]
--
-- A bookmark's name holds letters, digits and `_`, 40 at most: any other character of the language is written `_` and
-- its two hexadecimal digits (`c#`: `c_23`). The digits are drawn from the block's place and text, so that a document
-- converted twice is the same, and pasting one document into another does not bring the same name twice.
--
-- The second kind of bookmark, read back by word-nesting.mjs (same rule: keep the two in step):
--
--   _md2nIn_<8 hexadecimal digits>_<b|q><n>
--
-- A table, a drawing or a callout inside a list item (`b`) is, for Word, between two lists. A quotation (`q`) is, for
-- Word, a paragraph style: it holds neither another quotation nor a list, code, a table or a drawing. `<n>` is how many
-- list items the block is in. A quotation of plain paragraphs, which its style says well enough, gets no bookmark.
--
-- The third and fourth kinds, read back by word-emphasis.mjs (same rule), for what Word drops when it saves because the
-- style already says it: bold in a bold heading, italic in an italic caption, a column aligned left.
--
--   _md2nEmph_<8 hexadecimal digits>_<b|i>    bold or italic text, where a style may be bold or italic
--   _md2nLeft_<8 hexadecimal digits>          in the first cell of a column aligned left (`:---`)
--
-- The fifth kind, read back by word-links.mjs (same rule), around each relative link, which Word's Save As makes absolute:
--
--   _md2nLink_<8 hexadecimal digits>_<FNV-1a, 32 bits, of the path without its fragment, `%20` and the like decoded>
--
-- Inside the link, not around it: Word writes a link next to a bookmark's end as a `HYPERLINK` field. An encoded `?`
-- stays encoded, `%3f`. A bold or italic link of the two kinds above has their bookmark inside it for the same reason.
--
-- One filter for every channel: md2nativedocx.lua runs it in the CLI (and so the VS Code extension and the MCP server),
-- and the browser converter hands this very file to pandoc.wasm when it writes a .docx. After the diagrams are drawn.
--
-- Security (AGENTS.md rule 2): the language comes from the document. Only a name of plain characters is kept, and what
-- is written of it in the XML is letters, digits and `_`.

if FORMAT ~= 'docx' then return {} end

local NAME_MAX = 40
-- Bookmark ids: far above Pandoc's own small counters, and apart from crossrefs.lua's (900000 and up).
local ID_BASE = 800000

-- `_<language>` as the end of a bookmark's name; empty without a language, or for one no Markdown fence could hold.
local function language_suffix(language, room)
  if not language or not language:match('^[A-Za-z0-9][A-Za-z0-9_+#.-]*$') then return '' end
  local suffix = '_' .. language:gsub('[^A-Za-z0-9]', function(c) return string.format('_%02x', c:byte()) end)
  return #suffix <= room and suffix or ''
end

local count = 0
local NESTING_ID_BASE = 700000
local nesting_count = 0

-- `blocks` between the two ends of a bookmark. Beyond nine levels, more than Word's lists have, nothing is kept.
local function bookmarked(kind, depth, blocks)
  if depth > 9 then return blocks end
  nesting_count = nesting_count + 1
  local id = NESTING_ID_BASE + nesting_count
  local digits = pandoc.utils.sha1(nesting_count .. '\n' .. pandoc.utils.stringify(blocks)):sub(1, 8)
  local out = pandoc.Blocks({ pandoc.RawBlock('openxml', '<w:bookmarkStart w:id="' .. id .. '" w:name="_md2nIn_' .. digits .. '_' .. kind .. depth .. '"/>') })
  out:extend(blocks)
  out:insert(pandoc.RawBlock('openxml', '<w:bookmarkEnd w:id="' .. id .. '"/>'))
  return out
end

-- How many tables a raw block opens, less those it closes: a callout is written as one raw block that opens its table,
-- its content, and one that closes it (callouts.lua).
local function tables_opened(block)
  if block.t ~= 'RawBlock' or block.format ~= 'openxml' then return 0 end
  local _, opened = block.text:gsub('<w:tbl>', '')
  local _, closed = block.text:gsub('</w:tbl>', '')
  return opened - closed
end

-- What Pandoc writes in a list item without the item's numbering, so that Word sees the list stop there.
local function leaves_list(block)
  return block.t == 'Table' or block.t == 'HorizontalRule' or block.t == 'Figure' or (block.t == 'RawBlock' and block.format == 'openxml')
end

-- An item that starts with such a block would have no bullet or number, and the next one would take its number: an
-- empty line carries them, above the block. Read back, it is left out (word-nesting.mjs).
local function with_first_line(blocks)
  if #blocks > 0 and leaves_list(blocks[1]) then blocks:insert(1, pandoc.Plain({ pandoc.RawInline('openxml', '<w:r><w:t></w:t></w:r>') })) end
  return blocks
end

-- `depth`: the list items around these blocks; `quoted`: inside a quotation; `keep`: in a list item that starts with
-- a paragraph, without which Word shows no item at all.
local function nested(blocks, depth, quoted, keep)
  local out = pandoc.Blocks({})
  local i = 1
  while i <= #blocks do
    local block = blocks[i]
    if block.t == 'BulletList' or block.t == 'OrderedList' then
      local items = block.content
      for k = 1, #items do
        local item = with_first_line(items[k])
        local first = item[1]
        items[k] = nested(item, depth + 1, quoted, first ~= nil and (first.t == 'Para' or first.t == 'Plain' or first.t == 'CodeBlock'))
      end
      block.content = items
      out:insert(block)
    elseif block.t == 'BlockQuote' then
      local plain = not quoted
      for _, inner in ipairs(block.content) do plain = plain and (inner.t == 'Para' or inner.t == 'Plain') end
      block.content = nested(block.content, depth, true, false)
      if plain then out:insert(block) else out:extend(bookmarked('q', depth, pandoc.Blocks({ block }))) end
    else
      -- A callout is one block, from the raw block that opens its table to the one that closes it.
      local whole = pandoc.Blocks({ block })
      local open = tables_opened(block)
      while open > 0 and i < #blocks do
        i = i + 1
        whole:insert(blocks[i])
        open = open + tables_opened(blocks[i])
      end
      if keep and leaves_list(block) then out:extend(bookmarked('b', depth, whole)) else out:extend(whole) end
    end
    i = i + 1
  end
  return out
end

local EMPHASIS_ID_BASE = 600000
local emphasis_count = 0

-- The two ends of a bookmark named `_md2n<kind>_<digits><suffix>`.
local function emphasis_ends(kind, text, suffix)
  emphasis_count = emphasis_count + 1
  local id = EMPHASIS_ID_BASE + emphasis_count
  local digits = pandoc.utils.sha1(emphasis_count .. '\n' .. text):sub(1, 8)
  return pandoc.RawInline('openxml', '<w:bookmarkStart w:id="' .. id .. '" w:name="_md2n' .. kind .. '_' .. digits .. suffix .. '"/>'),
    pandoc.RawInline('openxml', '<w:bookmarkEnd w:id="' .. id .. '"/>')
end

local function emphasised(letter)
  return function(inline)
    local first, last = emphasis_ends('Emph', pandoc.utils.stringify(inline), '_' .. letter)
    if #inline.content == 1 and inline.content[1].t == 'Link' then
      inline.content[1].content:insert(1, first)
      inline.content[1].content:insert(last)
      return inline
    end
    return { first, inline, last }
  end
end

local EMPHASIS = { Strong = emphasised('b'), Emph = emphasised('i') }

-- FNV-1a, 32 bits: a few lines on both sides, where the reader has no SHA-1.
local function checksum(text)
  local hash = 0x811c9dc5
  for i = 1, #text do hash = ((hash ~ text:byte(i)) * 0x01000193) & 0xffffffff end
  return string.format('%08x', hash)
end

local function relative_link(link)
  local path = link.target:gsub('#.*$', '')
  if path == '' or path:match('^%a[%w+.-]*:') then return nil end
  path = path:gsub('%%(%x%x)', function(hex)
    -- An encoded `?` is part of the file's name, which a plain one ends: told apart.
    if hex:lower() == '3f' then return '%3f' end
    return string.char(tonumber(hex, 16))
  end)
  local first, last = emphasis_ends('Link', path, '_' .. checksum(path))
  link.content:insert(1, first)
  link.content:insert(last)
  return link
end

-- Marks the first cell of each column aligned left. A cell that starts with a list or a table has no line for it.
local function mark_left_columns(tbl)
  local row = tbl.head.rows[1] or (tbl.bodies[1] and tbl.bodies[1].body[1])
  if not row then return end
  local column = 1
  for _, cell in ipairs(row.cells) do
    local spec = tbl.colspecs[column]
    if spec and spec[1] == 'AlignLeft' then
      local contents = cell.contents
      if #contents == 0 then contents = pandoc.Blocks({ pandoc.Plain({}) }) end
      if contents[1].t == 'Plain' or contents[1].t == 'Para' then
        local first, last = emphasis_ends('Left', tostring(column), '')
        contents[1].content:insert(1, last)
        contents[1].content:insert(1, first)
        cell.contents = contents
      end
    end
    column = column + cell.col_span
  end
end

-- Where a style may be bold or italic: titles, captions, defined terms, a table's header row, quotations. Elsewhere
-- text is of no style of its own, and Word keeps what is written.
local TITLES = { 'title', 'subtitle', 'author', 'date' }
local STYLED_DIVS = { ['Image Caption'] = true, ['Table Caption'] = true, ['Callout Title'] = true }
local styled_places
styled_places = {
  traverse = 'topdown',
  Header = function(header)
    header.content = header.content:walk(EMPHASIS)
    return header, false
  end,
  BlockQuote = function(quote)
    quote.content = quote.content:walk(EMPHASIS)
    return quote, false
  end,
  Div = function(div)
    if not STYLED_DIVS[div.attributes['custom-style'] or ''] then return nil end
    div.content = div.content:walk(EMPHASIS)
    return div, false
  end,
  DefinitionList = function(list)
    local items = list.content
    for _, item in ipairs(items) do
      item[1] = pandoc.Inlines(item[1]):walk(EMPHASIS)
      for i, definition in ipairs(item[2]) do item[2][i] = pandoc.Blocks(definition):walk(styled_places) end
    end
    list.content = items
    return list, false
  end,
  Figure = function(figure)
    figure.caption.long = figure.caption.long:walk(EMPHASIS)
    return figure
  end,
  Table = function(tbl)
    tbl.caption.long = tbl.caption.long:walk(EMPHASIS)
    local function each_cell(rows, filter)
      for _, row in ipairs(rows) do
        for _, cell in ipairs(row.cells) do cell.contents = cell.contents:walk(filter) end
      end
    end
    each_cell(tbl.head.rows, EMPHASIS)
    for _, body in ipairs(tbl.bodies) do
      each_cell(body.head, styled_places)
      each_cell(body.body, styled_places)
    end
    mark_left_columns(tbl)
    return tbl, false
  end,
}

return {
  {
    Pandoc = function(doc)
      doc.blocks = nested(doc.blocks, 0, false, false):walk(styled_places)
      for _, key in ipairs(TITLES) do
        local value = doc.meta[key]
        if pandoc.utils.type(value) == 'Inlines' then doc.meta[key] = value:walk(EMPHASIS)
        elseif pandoc.utils.type(value) == 'List' then
          for i, one in ipairs(value) do
            if pandoc.utils.type(one) == 'Inlines' then value[i] = one:walk(EMPHASIS) end
          end
          doc.meta[key] = value
        end
      end
      return doc
    end,
  },
  {
    Link = relative_link,
    CodeBlock = function(block)
      count = count + 1
      local name = '_md2nCode_' .. pandoc.utils.sha1(count .. '\n' .. block.text):sub(1, 8)
      name = name .. language_suffix(block.classes[1], NAME_MAX - #name)
      local id = ID_BASE + count
      return {
        pandoc.RawBlock('openxml', '<w:bookmarkStart w:id="' .. id .. '" w:name="' .. name .. '"/>'),
        block,
        pandoc.RawBlock('openxml', '<w:bookmarkEnd w:id="' .. id .. '"/>'),
      }
    end,
  },
}
