-- pagebreaks.lua — `\newpage` (or `\pagebreak`) alone in its paragraph starts a new page.
--
-- It is how Pandoc Markdown is usually written for a page break: Pandoc reads it as raw TeX, which its Word,
-- LibreOffice and HTML writers leave out without a word. Here it becomes each format's own break. Also run as is by
-- the browser converter and the previews. The way back is packages/cli/src/word/word-page-breaks.mjs.
--
-- Nothing from the document is written: only the three fixed texts below (AGENTS.md rule 2).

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
      return doc
    end,
  },
}
