-- codeblocks.lua — Pandoc Lua filter that keeps, in a .docx, what Word has no place for: where each code block starts,
-- and its language.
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

return {
  {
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
