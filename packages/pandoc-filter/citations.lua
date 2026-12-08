-- citations.lua — Pandoc Lua filter for citations and the bibliography (TODO.md §5.1).
--
-- `[@key]`, `@key` and `[-@key]` resolved by Pandoc's own citeproc (pandoc.utils.citeproc), from a
-- bibliography file (BibTeX, BibLaTeX, CSL JSON or YAML) or from `references:` written in the document's
-- metadata, formatted by a CSL style (`csl:`, Chicago author-date by default), the bibliography written at the
-- end (or in a `::: {#refs}` div). Citeproc runs only when there is something to cite from: without a
-- bibliography, it would turn every `@word` of the text (a handle, an address) into "(word?)".
--
-- Runs last among the passes that read citations: crossrefs.lua must have turned `@fig:x` into its reference
-- first, or citeproc would take it for a missing bibliography key.
--
-- Security (AGENTS.md, Security table): Pandoc 3.1.3's `--sandbox` does not stop citeproc. Whatever the
-- metadata names as `bibliography`, `csl` (or `citation-style`) and `citation-abbreviations` is read from disk
-- or downloaded, sandbox or not. So under the sandbox (MD2NATIVEDOCX_SANDBOX=1, set by the CLI's `--sandbox`
-- and always by the MCP server), those four come from the caller only: MD2NATIVEDOCX_BIBLIOGRAPHY (paths
-- separated by the platform's path separator, `;` on Windows, `:` elsewhere) and MD2NATIVEDOCX_CSL, never from
-- the document. `references:` stays: it is data in the document itself. Each value dropped is reported. The
-- caller's values win in both modes, as Pandoc's own `--bibliography` and `--csl` do. In pandoc.wasm (the
-- browser converter and the Word add-in), which has no file system to read from and no network, the
-- document's are dropped the same way, so that its `references:` still work.
--
-- Rule 2: citeproc writes Pandoc elements, which Pandoc's writer escapes; this file writes no raw XML.

-- The metadata fields citeproc reads a file or a URL from.
local FETCHED_FIELDS = { 'bibliography', 'csl', 'citation-style', 'citation-abbreviations' }

local function warn(message)
  -- pandoc.wasm (the browser converter) has no stderr a filter can write to: there, Pandoc's own log.
  if pandoc.system.os == 'wasi' and pandoc.log then
    pandoc.log.warn(message)
    return
  end
  -- A warning about the document as a whole, not a diagram (diagramWarnings.mjs).
  io.stderr:write('md2nativedocx-document:\n')
  io.stderr:write('md2nativedocx: ' .. message .. '\n')
  io.stderr:flush()
end

-- The caller's paths: MD2NATIVEDOCX_BIBLIOGRAPHY split on the platform's path separator (`;` on Windows,
-- where `:` is in every absolute path).
local function caller_bibliography()
  local raw = os.getenv('MD2NATIVEDOCX_BIBLIOGRAPHY')
  if not raw or raw == '' then return nil end
  local separator = package.config:sub(1, 1) == '\\' and ';' or ':'
  local paths = pandoc.List()
  for path in raw:gmatch('[^' .. separator .. ']+') do paths:insert(pandoc.MetaString(path)) end
  if #paths == 0 then return nil end
  return pandoc.MetaList(paths)
end

local function caller_csl()
  local raw = os.getenv('MD2NATIVEDOCX_CSL')
  if not raw or raw == '' then return nil end
  return pandoc.MetaString(raw)
end

-- What a metadata value names, for a warning: a string, or the strings of a list, joined.
local function named(value)
  if value == nil then return '' end
  if pandoc.utils.type(value) == 'List' then
    local parts = {}
    for _, item in ipairs(value) do parts[#parts + 1] = pandoc.utils.stringify(item) end
    return table.concat(parts, ', ')
  end
  return pandoc.utils.stringify(value)
end


return {
  {
    Pandoc = function(doc)
      -- The browser converter's first pass writes JSON for its own next step: cite on the final pass only.
      if FORMAT == 'json' or FORMAT == 'native' then return nil end
      local meta = doc.meta
      local in_browser = pandoc.system.os == 'wasi'
      local sandboxed = in_browser or os.getenv('MD2NATIVEDOCX_SANDBOX') == '1'

      local bibliography, csl = caller_bibliography(), caller_csl()
      -- The fields the caller's own values replace: dropping the document's says nothing new.
      local replaced = { bibliography = bibliography ~= nil, csl = csl ~= nil, ['citation-style'] = csl ~= nil }
      if sandboxed then
        local dropped = {}
        for _, field in ipairs(FETCHED_FIELDS) do
          if meta[field] ~= nil then
            if not replaced[field] then dropped[#dropped + 1] = field .. ': ' .. named(meta[field]) end
            meta[field] = nil
          end
        end
        if #dropped > 0 then
          local list = table.concat(dropped, '; ')
          if in_browser then
            warn('this page reads no bibliography or citation style file (' .. list .. '); write the entries under references: in the front matter')
          else
            warn('sandbox mode reads no bibliography or citation style the document names (' .. list .. '); write the entries under references: in the front matter, or give the file to the converter (--bibliography, --csl)')
          end
        end
      end
      if bibliography then meta.bibliography = bibliography end
      if csl then
        meta.csl = csl
        meta['citation-style'] = nil
      end
      doc.meta = meta

      if meta.bibliography == nil and meta.references == nil then return doc end
      local ok, result = pcall(pandoc.utils.citeproc, doc)
      if not ok then
        -- A bibliography or style that cannot be read or parsed: the document still converts, citations as
        -- written, and the person is told why.
        warn('citations left as written: ' .. tostring(result))
        return doc
      end
      return result
    end,
  },
}
