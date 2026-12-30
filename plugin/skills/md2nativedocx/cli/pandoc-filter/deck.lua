-- deck.lua: the Markdown of a slide deck (`.pptx`, ADR 0019) read into Pandoc's JSON with everything the other
-- formats settle while writing already settled: revisions, equations, numbered captions, references, citations. The
-- slide layout (packages/cli/src/deck/slideLayout.mjs) needs the text as it will be shown to know what fits.
--
-- The filters are the project's own, unchanged. Those that wait for the last pass skip JSON: they are told the
-- format the document is for.
FORMAT = 'pptx'

local filter_dir = debug.getinfo(1, 'S').source:match('^@(.*[/\\])') or ''
local critic = dofile(filter_dir .. 'criticmarkup.lua')
local callouts = dofile(filter_dir .. 'callouts.lua')
local equations = dofile(filter_dir .. 'equations.lua')
local crossrefs = dofile(filter_dir .. 'crossrefs.lua')
local citations = dofile(filter_dir .. 'citations.lua')

-- The caller's language, when the document sets none (validated by the CLI, documentLanguage.mjs).
local language = {
  Meta = function(meta)
    local default = os.getenv('MD2NATIVEDOCX_LANG')
    if meta.lang ~= nil or default == nil or default == '' then return nil end
    meta.lang = default
    return meta
  end,
}

return { language, critic[1], equations[1], callouts[2], crossrefs[1], crossrefs[2], citations[1], critic[2] }
