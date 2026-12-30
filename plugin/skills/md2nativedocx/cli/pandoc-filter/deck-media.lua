-- deck-media.lua: hands Pandoc the pictures of a slide deck (ADR 0019) while its `--sandbox` stays on, under which it
-- reads no picture by itself. packages/cli/src/deck/markdownDeck.mjs wrote each one in the folder this runs in, under
-- its name with every byte but letters, digits, `.`, `_` and `-` written `%XX`: Lua opens no accented name on Windows,
-- and no name can lead out of that folder.
local MIME = { png = 'image/png', jpg = 'image/jpeg', jpeg = 'image/jpeg', gif = 'image/gif', webp = 'image/webp', bmp = 'image/bmp' }

local function file_name(src)
  return (src:gsub('[^A-Za-z0-9._-]', function(byte) return ('%%%02X'):format(byte:byte()) end))
end

function Pandoc(doc)
  doc.blocks:walk({
    Image = function(image)
      local mime = MIME[image.src:match('%.(%a+)$') or '']
      local file = mime and io.open(file_name(image.src), 'rb')
      if file then
        pandoc.mediabag.insert(image.src, mime, file:read('a'))
        file:close()
      end
    end,
  })
end
