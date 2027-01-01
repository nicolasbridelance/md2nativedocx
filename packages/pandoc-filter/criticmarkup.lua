-- criticmarkup.lua — Pandoc Lua filter for CriticMarkup (TODO.md §5.1, lot B).
--
-- `{++ added ++}`, `{-- deleted --}`, `{~~ old ~> new ~~}`, `{>> comment <<}` and `{== highlighted ==}`
-- become Word revisions and comments. Pandoc's Markdown reader cannot read the delimiters (`{--` turns into
-- `{–`, `~~` opens a strikeout), so the caller marks them first: `packages/cli/src/criticMarkup.mjs`
-- replaces each delimiter of a complete construct with one private-use character (U+FFF80 onwards), which
-- Pandoc keeps as text. Without that step this filter finds nothing and changes nothing.
--
-- Two passes:
-- 1. `critic_read`, whatever the output: the marks become the spans Pandoc's `.docx` reader produces from
--    Word revisions (`--track-changes=all`) and its `.docx` writer turns back into them: `insertion` and
--    `deletion` with `author` and `date`, `comment-start` (the comment's text) and `comment-end` around the
--    commented text, `mark` for a highlight. A construct that does not close in the same run of text (it
--    crosses a bold, a link) keeps its delimiters as text, and code gets its delimiters back.
-- 2. `critic_write`, by format. `.docx`: nothing to do, Pandoc writes `w:ins`, `w:del` and comments itself.
--    `.odt`: Pandoc's ODF writer has no revisions or comments, so this filter writes LibreOffice's own:
--    revisions as `text:changed-region`s in a `text:tracked-changes` block, which the derived template
--    writes first in `office:text` (`md2n-tracked-changes`, AGENTS.md rule 7), comments as ODF annotations,
--    a highlight as a text style. HTML
--    and other outputs: the same underline and strike-through, a comment as a footnote after the text it is
--    on. Pandoc's own JSON and Markdown outputs keep the spans, so the browser converter's read pass hands
--    them on.
--
-- Revision author: the document's `revision-author`, else its first `author`, else "Markdown". Date: its
-- `revision-date`, else `SOURCE_DATE_EPOCH`, else now (UTC).
--
-- Security (AGENTS.md rule 2): text inside the constructs goes through Pandoc's writers; the only raw XML
-- here is ODF's: the annotations and the tracked changes, whose author, date, comment text and deleted text
-- are escaped first, and whose ids come from counters, never from the document.

local FIRST_MARK = 0xFFF80
local DELIMITERS = { '{++', '++}', '{--', '--}', '{~~', '~>', '~~}', '{>>', '<<}', '{==', '==}' }
local INS_OPEN, INS_CLOSE, DEL_OPEN, DEL_CLOSE, SUB_OPEN, SUB_MID, SUB_CLOSE = 1, 2, 3, 4, 5, 6, 7
local COMMENT_OPEN, COMMENT_CLOSE, HIGHLIGHT_OPEN, HIGHLIGHT_CLOSE = 8, 9, 10, 11
local CLOSER = { [INS_OPEN] = INS_CLOSE, [DEL_OPEN] = DEL_CLOSE, [SUB_OPEN] = SUB_CLOSE,
  [COMMENT_OPEN] = COMMENT_CLOSE, [HIGHLIGHT_OPEN] = HIGHLIGHT_CLOSE }

local function mark_index(code)
  local k = code - FIRST_MARK + 1
  if k >= 1 and k <= #DELIMITERS then return k end
  return nil
end

local function has_marks(text)
  for _, code in utf8.codes(text) do
    if mark_index(code) then return true end
  end
  return false
end

-- Text with every mark turned back into its delimiter, for code, raw text and link targets.
local function unmark(text)
  if not has_marks(text) then return text end
  local out = {}
  for _, code in utf8.codes(text) do
    local k = mark_index(code)
    out[#out + 1] = k and DELIMITERS[k] or utf8.char(code)
  end
  return table.concat(out)
end

local function xml_escape(text)
  return (text:gsub('[&<>"\']', { ['&'] = '&amp;', ['<'] = '&lt;', ['>'] = '&gt;', ['"'] = '&quot;', ["'"] = '&apos;' }))
end

-------------------------------------------------------------------------------------------------- pass 1

local author, date
local comment_count = 0

local function revision_author(meta)
  if meta['revision-author'] then return pandoc.utils.stringify(meta['revision-author']) end
  local a = meta.author
  if a then
    if pandoc.utils.type(a) == 'List' then a = a[1] end
    if a then
      local name = pandoc.utils.stringify(a)
      if name ~= '' then return name end
    end
  end
  return 'Markdown'
end

local function revision_date(meta)
  if meta['revision-date'] then
    local d = pandoc.utils.stringify(meta['revision-date'])
    if d:match('^%d%d%d%d%-%d%d%-%d%d$') then return d .. 'T00:00:00Z' end
    if d:match('^%d%d%d%d%-%d%d%-%d%dT%d%d:%d%d:%d%dZ?$') then return d end
  end
  local epoch = tonumber(os.getenv('SOURCE_DATE_EPOCH') or '')
  return os.date('!%Y-%m-%dT%H:%M:%SZ', epoch)
end

-- An inline list as items: inlines, and `{ mark = k }` for each mark found in a Str.
local function tokens_of(inlines)
  local items = {}
  for _, el in ipairs(inlines) do
    if el.t == 'Str' and has_marks(el.text) then
      local buf = {}
      for _, code in utf8.codes(el.text) do
        local k = mark_index(code)
        if k then
          if #buf > 0 then items[#items + 1] = pandoc.Str(table.concat(buf)); buf = {} end
          items[#items + 1] = { mark = k }
        else
          buf[#buf + 1] = utf8.char(code)
        end
      end
      if #buf > 0 then items[#items + 1] = pandoc.Str(table.concat(buf)) end
    else
      items[#items + 1] = el
    end
  end
  return items
end

local function find_mark(items, k, from)
  for j = from, #items do
    if items[j].mark == k then return j end
  end
  return nil
end

local function trimmed(list)
  local function blank(el) return el and (el.t == 'Space' or el.t == 'SoftBreak') end
  while blank(list[1]) do list:remove(1) end
  while blank(list[#list]) do list:remove(#list) end
  return list
end

local build -- items i..j (exclusive bounds handled by caller) to inlines, defined below

local function span(content, class)
  return pandoc.Span(content, pandoc.Attr('', { class }, { author = author, date = date }))
end

-- The inlines `commented` with each of `contents` as a comment on them, in order.
local function comments_on(contents, commented)
  local starts, ends = pandoc.List(), pandoc.List()
  for _, content in ipairs(contents) do
    comment_count = comment_count + 1
    local id = tostring(comment_count)
    starts:insert(pandoc.Span(content, pandoc.Attr('', { 'comment-start' }, { id = id, author = author, date = date })))
    ends:insert(pandoc.Span({}, pandoc.Attr('', { 'comment-end' }, { id = id })))
  end
  starts:extend(commented)
  starts:extend(ends)
  return starts
end

-- Items `from`..`to` as inlines, constructs turned into spans; an unmatched mark is its delimiter again.
build = function(items, from, to)
  local out = pandoc.List()
  local i = from
  while i <= to do
    local item = items[i]
    local k = item.mark
    local close = k and CLOSER[k] and find_mark(items, CLOSER[k], i + 1)
    if close and close > to then close = nil end
    if k == SUB_OPEN and close then
      local mid = find_mark(items, SUB_MID, i + 1)
      if mid and mid < close then
        out:insert(span(trimmed(build(items, i + 1, mid - 1)), 'deletion'))
        out:insert(span(trimmed(build(items, mid + 1, close - 1)), 'insertion'))
      else
        close = nil
      end
    elseif k == INS_OPEN and close then
      out:insert(span(trimmed(build(items, i + 1, close - 1)), 'insertion'))
    elseif k == DEL_OPEN and close then
      out:insert(span(trimmed(build(items, i + 1, close - 1)), 'deletion'))
    elseif k == COMMENT_OPEN and close then
      out:extend(comments_on({ trimmed(build(items, i + 1, close - 1)) }, {}))
    elseif k == HIGHLIGHT_OPEN and close then
      local highlighted = trimmed(build(items, i + 1, close - 1))
      -- `{== text ==}{>> one <<}{>> two <<}`: every comment that follows is on the highlighted text.
      local comments = pandoc.List()
      while items[close + 1] and items[close + 1].mark == COMMENT_OPEN do
        local comment_close = find_mark(items, COMMENT_CLOSE, close + 2)
        if not comment_close or comment_close > to then break end
        comments:insert(trimmed(build(items, close + 2, comment_close - 1)))
        close = comment_close
      end
      if #comments > 0 then
        out:extend(comments_on(comments, highlighted))
      else
        out:insert(pandoc.Span(highlighted, pandoc.Attr('', { 'mark' })))
      end
    end
    if close then
      i = close + 1
    else
      out:insert(k and pandoc.Str(DELIMITERS[k]) or item)
      i = i + 1
    end
  end
  return out
end

local function read_inlines(inlines)
  local marked = false
  for _, el in ipairs(inlines) do
    if el.t == 'Str' and has_marks(el.text) then marked = true; break end
  end
  if not marked then return nil end
  local items = tokens_of(inlines)
  return build(items, 1, #items)
end

local function unmark_text(el)
  if has_marks(el.text) then
    el.text = unmark(el.text)
    return el
  end
  return nil
end

local critic_read = {
  Pandoc = function(doc)
    author = revision_author(doc.meta)
    date = revision_date(doc.meta)
    comment_count = 0
    return doc:walk({
      Code = unmark_text,
      CodeBlock = unmark_text,
      RawInline = unmark_text,
      RawBlock = unmark_text,
      Math = unmark_text,
      Link = function(link)
        if has_marks(link.target) then link.target = unmark(link.target); return link end
      end,
      Image = function(image)
        if has_marks(image.src) then image.src = unmark(image.src); return image end
      end,
      Inlines = read_inlines,
    })
  end,
}

-------------------------------------------------------------------------------------------------- pass 2

local KEEP_SPANS = { docx = true, json = true, native = true, markdown = true, gfm = true, commonmark = true,
  commonmark_x = true, markdown_strict = true, markdown_phpextra = true, markdown_mmd = true }
local is_odt = FORMAT == 'odt' or FORMAT == 'opendocument'
local ODF_MARK_STYLE = '<style:style style:name="md2n-mark" style:family="text"><style:text-properties fo:background-color="#ffff00"/></style:style>'

local function odf_annotation(start)
  local name = 'md2n-comment-' .. xml_escape(start.attributes.id or '')
  return '<office:annotation office:name="' .. name .. '"><dc:creator>' .. xml_escape(start.attributes.author or '') ..
    '</dc:creator><dc:date>' .. xml_escape(start.attributes.date or '') .. '</dc:date><text:p>' ..
    xml_escape(pandoc.utils.stringify(start.content)) .. '</text:p></office:annotation>'
end

-- An ODF revision's author and date (`office:change-info`).
local function odf_change_info(span)
  return '<office:change-info><dc:creator>' .. xml_escape(span.attributes.author or '') .. '</dc:creator><dc:date>' ..
    xml_escape(span.attributes.date or '') .. '</dc:date></office:change-info>'
end

-- A revision as ODF writes it: a `text:changed-region` in the `text:tracked-changes` block (returned second),
-- and in the text the marks that point to it (returned first). An insertion stays in the text between
-- `text:change-start` and `text:change-end`; a deletion leaves the text and lives in its region, as plain
-- text (its formatting is not kept there; Pandoc's writer, which escapes the rest, never sees it).
local function odf_revision(span, id)
  local ref = 'text:change-id="' .. id .. '"'
  local region_open = '<text:changed-region xml:id="' .. id .. '" text:id="' .. id .. '">'
  if span.classes:includes('insertion') then
    local out = pandoc.List({ pandoc.RawInline('opendocument', '<text:change-start ' .. ref .. '/>') })
    out:extend(span.content)
    out:insert(pandoc.RawInline('opendocument', '<text:change-end ' .. ref .. '/>'))
    return out, region_open .. '<text:insertion>' .. odf_change_info(span) .. '</text:insertion></text:changed-region>'
  end
  return pandoc.RawInline('opendocument', '<text:change ' .. ref .. '/>'),
    region_open .. '<text:deletion>' .. odf_change_info(span) .. '<text:p>' ..
    xml_escape(pandoc.utils.stringify(span.content)) .. '</text:p></text:deletion></text:changed-region>'
end

local critic_write = {
  Pandoc = function(doc)
    if KEEP_SPANS[FORMAT] then return nil end
    local highlighted = false
    local comments = {} -- outside a .odt, each comment's text until its end, where its footnote goes
    local regions = {} -- in a .odt, the revisions' `text:changed-region`s
    doc = doc:walk({
      Span = function(el)
        local revision = el.classes:includes('insertion') or el.classes:includes('deletion')
        if revision and is_odt then
          -- Ids from a counter, never from the document (rule 2).
          local text, region = odf_revision(el, 'md2n-change-' .. (#regions + 1))
          regions[#regions + 1] = region
          return text
        end
        if el.classes:includes('insertion') then return pandoc.Underline(el.content) end
        if el.classes:includes('deletion') then return pandoc.Strikeout(el.content) end
        if el.classes:includes('comment-start') then
          if is_odt then return pandoc.RawInline('opendocument', odf_annotation(el)) end
          comments[el.attributes.id or ''] = el.content
          return {}
        end
        if el.classes:includes('comment-end') then
          if is_odt then
            return pandoc.RawInline('opendocument', '<office:annotation-end office:name="md2n-comment-' .. xml_escape(el.attributes.id or '') .. '"/>')
          end
          -- The walk goes in document order, so the comment's start has been seen.
          local text = comments[el.attributes.id or '']
          return text and pandoc.Note({ pandoc.Para(text) }) or {}
        end
        if is_odt and el.classes:includes('mark') then
          highlighted = true
          local out = pandoc.List({ pandoc.RawInline('opendocument', '<text:span text:style-name="md2n-mark">') })
          out:extend(el.content)
          out:insert(pandoc.RawInline('opendocument', '</text:span>'))
          return out
        end
        return nil
      end,
    })
    if highlighted then
      local styles = doc.meta['md2n-automatic-styles']
      local list = styles and pandoc.MetaList(styles) or pandoc.MetaList({})
      list:insert(pandoc.MetaInlines({ pandoc.RawInline('opendocument', ODF_MARK_STYLE) }))
      doc.meta['md2n-automatic-styles'] = list
    end
    -- Written first in `office:text` by the derived template (packages/cli/assets/md2nativedocx.opendocument);
    -- recording stays off, as in the `.docx`, so further edits are not tracked unless the reader turns it on.
    if #regions > 0 then
      doc.meta['md2n-tracked-changes'] = pandoc.MetaInlines({ pandoc.RawInline('opendocument',
        '<text:tracked-changes text:track-changes="false">' .. table.concat(regions) .. '</text:tracked-changes>') })
    else
      doc.meta['md2n-tracked-changes'] = nil
    end
    return doc
  end,
}

return { critic_read, critic_write }
