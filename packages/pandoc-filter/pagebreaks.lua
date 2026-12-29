-- pagebreaks.lua — `\newpage` (or `\pagebreak`) alone in its paragraph starts a new page, and any other raw markup
-- Word or LibreOffice has no place for is said.
--
-- It is how Pandoc Markdown is usually written for a page break: Pandoc reads it as raw TeX, which its Word,
-- LibreOffice and HTML writers leave out without a word. Here it becomes each format's own break. Also run as is by
-- the browser converter and the previews. The way back is packages/cli/src/word/word-page-breaks.mjs.
--
-- Pandoc's Word and LibreOffice writers drop every other piece of raw HTML or TeX the same way (`<kbd>`, `<img>`,
-- `\vspace`): a document that lost something must not look whole (ADR 0023 §B), so what is left out is named, once per
-- kind. Last of the filters that write, so that what another one has turned into something is not counted.
--
-- Nothing from the document is written: only the three fixed texts below (AGENTS.md rule 2). The messages name tags and
-- commands, letters and digits only.

-- What Ctrl+Enter gives in Word.
local DOCX_BREAK = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
-- An empty paragraph that starts a page.
local ODF_STYLE = '<style:style style:name="md2nPageBreak" style:family="paragraph" style:parent-style-name="Text_20_body">'
  .. '<style:paragraph-properties fo:break-before="page"/></style:style>'
local ODF_BREAK = '<text:p text:style-name="md2nPageBreak"/>'
-- The preview shows where the page ends; its style sheet makes it a real break in print (the PDF).
local HTML_BREAK = '<div class="md2n-page-break"></div>'

local function is_page_break(block)
  if block.format ~= 'tex' and block.format ~= 'latex' then return false end
  local text = block.text:match('^%s*(.-)%s*$')
  return text == '\\newpage' or text == '\\pagebreak'
end

-- The raw format each writer takes: anything else raw is left out.
local WRITTEN = { docx = 'openxml', odt = 'opendocument' }
local MAX_NAMES = 8

-- `md2nativedocx: …` is a warning, `md2nativedocx (info): …` a note: something to know, nothing to fix.
local function say(message, is_note)
  -- pandoc.wasm (the browser converter) has no stderr a filter can write to: there, Pandoc's own log.
  if pandoc.system.os == 'wasi' and pandoc.log then
    if is_note then pandoc.log.info(message) else pandoc.log.warn(message) end
    return
  end
  io.stderr:write('md2nativedocx-document:\n')
  io.stderr:write((is_note and 'md2nativedocx (info): ' or 'md2nativedocx: ') .. message .. '\n')
  io.stderr:flush()
end

-- Names in the order they are first met, as one text.
local function names()
  local seen, list = {}, {}
  return {
    add = function(name)
      if seen[name] then return end
      seen[name] = true
      list[#list + 1] = name
    end,
    text = function()
      if #list == 0 then return nil end
      local shown = table.concat(list, ', ', 1, math.min(#list, MAX_NAMES))
      return #list > MAX_NAMES and shown .. '…' or shown
    end,
  }
end

local function say_what_is_left_out(blocks)
  local comments, tags, commands, others = 0, names(), names(), names()
  local function look(raw)
    if raw.format == WRITTEN[FORMAT] then return nil end
    if raw.format:match('^html') then
      local rest, count = raw.text:gsub('<!%-%-.-%-%->', '')
      comments = comments + count
      for name in rest:gmatch('<(%a[%w-]*)') do tags.add('<' .. name:lower() .. '>') end
    elseif raw.format == 'tex' or raw.format == 'latex' then
      local found = false
      for name in raw.text:gmatch('\\(%a+)') do
        found = true
        -- What an environment holds is lost with it: its own name says more than `\begin`.
        if name ~= 'begin' and name ~= 'end' then commands.add('\\' .. name) end
      end
      for name in raw.text:gmatch('\\begin{(%a+)%*?}') do commands.add('\\begin{' .. name .. '}') end
      if not found and raw.text:match('%S') then others.add('latex') end
    elseif raw.text:match('%S') then
      others.add(raw.format:match('^[%w_-]+$') or 'unknown')
    end
    return nil
  end
  blocks:walk({ RawBlock = look, RawInline = look })
  if tags.text() then say('HTML tags left out, the document has no place for them (text between tags is kept): ' .. tags.text()) end
  if commands.text() then say('raw TeX left out, only equations and \\newpage are read: ' .. commands.text()) end
  if others.text() then say('raw content for another format left out: ' .. others.text()) end
  if comments > 0 then say(comments .. ' HTML comment(s) left out of the document', true) end
end

return {
  {
    Pandoc = function(doc)
      local written
      if FORMAT == 'docx' then written = pandoc.RawBlock('openxml', DOCX_BREAK)
      elseif FORMAT == 'odt' then written = pandoc.RawBlock('opendocument', ODF_BREAK)
      elseif FORMAT:match('^html') then written = pandoc.RawBlock('html', HTML_BREAK)
      else return nil end
      local found = false
      doc.blocks = doc.blocks:walk({
        RawBlock = function(block)
          if not is_page_break(block) then return nil end
          found = true
          return written
        end,
      })
      if found and FORMAT == 'odt' then
        local list = doc.meta['md2n-automatic-styles'] or pandoc.MetaList({})
        list:insert(pandoc.MetaInlines({ pandoc.RawInline('opendocument', ODF_STYLE) }))
        doc.meta['md2n-automatic-styles'] = list
      end
      if WRITTEN[FORMAT] then say_what_is_left_out(doc.blocks) end
      return doc
    end,
  },
}
