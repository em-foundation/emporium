import '@$$emscript'
export const $U = $declare('COMPOSITE')

export function generate() {
    const out = $outfile('overlay-report.cjs')
    out.addText(String.raw`
const fs = require('node:fs')

const sections = new Map()
const inputs = new Map()
const map = fs.readFileSync('.out/main.map', 'utf8')

for (const line of map.split(/\r?\n/)) {
    const m = line.match(/^\s*[\da-f]+\s+[\da-f]+\s+([\da-f]+)\s+\d+\s+(.+)$/i)
    if (!m) continue
    const size = parseInt(m[1], 16)
    const name = m[2].trim()
    if (/^\.[^\s:()]+$/.test(name)) {    
        sections.set(name, size)
        continue
    }
    const input = name.match(/:\((\.overlay\..+)\)$/)
    if (input) {
        const key = input[1]
        inputs.set(key, (inputs.get(key) ?? 0) + size)
    }
}

const size = name => sections.get(name) ?? 0

const resident = {
    text: size('.text'),
    const: size('.const'),
    data: size('.data'),
    bss: size('.bss'),
}

const overlays = {}

for (const [section, bytes] of sections) {
    if (!/^\.\d{4}_/.test(section)) continue
    if (/_(data|bss)$/.test(section)) continue
    const name = section.slice(1)
    const text = inputs.get('.overlay.' + name + '.text') ?? 0
    const constants = inputs.get('.overlay.' + name + '.rodata') ?? 0
    overlays[name] = {
        text,
        const: constants,
        data: size(section + '_data'),
        bss: size(section + '_bss'),
        padding: bytes - text - constants,
    }
}

fs.writeFileSync(
    '.out/overlay.json',
    JSON.stringify({ resident, overlays }, null, 4) + '\n'
)
`)
    out.close()
}
