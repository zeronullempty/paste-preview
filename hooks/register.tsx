import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Shot } from '../types'

const ROWS = 10
const shots = atom({ plugin: 'paste-preview', key: 'shots' } as const, [])

let shown = ''

// Prints the PNG to draw for image $2 of session $1, making one when the paste
// is a JPEG, GIF or WebP: the terminal takes PNG alone. Prints nothing while
// the file is not there yet or is still being written.
// Undocumented layout: /private/tmp/claude-<uid>/<project>/<session id>/images/<n>.<ext>
const FIND = `
for src in /private/tmp/claude-$(id -u)/*/"$1"/images/"$2".*; do
  [ -s "$src" ] || continue
  case "$src" in
    *.png) printf %s "$src"; exit ;;
    *.jpg|*.jpeg|*.gif|*.webp) ;;
    *) continue ;;
  esac
  dir="\${TMPDIR:-/tmp}/claude-paste-preview/$1"; out="$dir/$2.png"
  if [ ! -s "$out" ] || [ "$src" -nt "$out" ]; then
    umask 077; mkdir -p "$dir" || exit
    in="$src"
    # A phone photo is stored sideways with a tag saying so, which the terminal
    # ignores. BMP has no such tag, so sips turns the pixels themselves.
    case "$src" in *.jp*g)
      in="$out.tmp.bmp"
      /usr/bin/sips -s format bmp "$src" --out "$in" >/dev/null 2>&1 || exit ;;
    esac
    /usr/bin/sips -s format png "$in" --out "$out.tmp.png" >/dev/null 2>&1 &&
      mv -f "$out.tmp.png" "$out"
    rm -f "$out.tmp.bmp"
    [ -s "$out" ] || exit
  fi
  printf %s "$out"; exit
done`

const load = async ($: EngineInterface, n: number): Promise<Shot | undefined> => {
  const id = await $.session.id()
  // The chip can land a moment before its file does.
  for (let i = 0; i < 10; i++) {
    try {
      const { stdout: file } = await $.process.run(['/bin/sh', '-c', FIND, 'sh', id, String(n)])
      if (file) {
        const { base64 } = await $.fs.read(file, { as: 'bytes', offset: 16, length: 8 })
        const b = Uint8Array.fromBase64(base64)
        const u32 = (o: number) => b[o]! * 2 ** 24 + b[o + 1]! * 65536 + b[o + 2]! * 256 + b[o + 3]!
        const [width, height] = [u32(0), u32(4)]
        if (width && height) return { n, file, width, height }
      }
    } catch {}
    await $.clock.sleep(150)
  }
  return undefined
}

const sync = async ($: EngineInterface, text: string) => {
  const ids = [...new Set([...text.matchAll(/\[Image #(\d+)\]/g)].map(m => Number(m[1])))]
  if (ids.join() === shown) return
  shown = ids.join()
  const want = shown
  const found = (await Promise.all(ids.map(n => load($, n)))).filter(s => s !== undefined)
  if (want === shown) await update($, shots, () => found)
}

export const register: Register = on => {
  on('prompt.edit', async ($, e, next) => {
    const box = await next(e)
    void sync($, box.text)
    return box
  })

  on('prompt.change', ($, e, next) => {
    void sync($, e.text)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, shots)
    if (list.length === 0 || e.surface !== 'terminal') return next(e)
    const { Box, Image, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" columnGap={2}>
        {list.slice(0, 4).map(s => {
          const columns = Math.max(4, Math.min(40, Math.round((ROWS * 2 * s.width) / s.height)))
          const rows = Math.max(1, Math.min(ROWS, Math.round((columns * s.height) / s.width / 2)))
          return (
            <Box key={`s${s.n}`} flexDirection="column">
              <Image source={{ file: s.file, format: 'png' }} columns={columns} rows={rows} alt={`Image ${s.n}`} />
              <Text dimColor>#{s.n} {s.width}x{s.height}</Text>
            </Box>
          )
        })}
      </Box>
    )
  })
}
