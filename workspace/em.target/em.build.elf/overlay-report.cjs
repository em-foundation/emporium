
const fs = require('node:fs')

const sections = new Map()
const inputs = new Map()
const map = fs.readFileSync('.out/main.map', 'utf8')
const sym = fs.readFileSync('.out/main.out.sym', 'utf8')

for (const line of map.split(/\r?\n/)) {
    const m = line.match(/^\s*([\da-f]+)\s+([\da-f]+)\s+([\da-f]+)\s+\d+\s+(.+)$/i)
    if (!m) continue
    const vma = parseInt(m[1], 16)
    const lma = parseInt(m[2], 16)
    const size = parseInt(m[3], 16)
    const name = m[4].trim()
    if (/^\.[^\s:()]+$/.test(name)) {
        sections.set(name, { vma, lma, size })
        continue
    }
    const input = name.match(/:\((\.overlay\..+)\)$/)
    if (input) {
        const key = input[1]
        inputs.set(key, (inputs.get(key) ?? 0) + size)
    }
}

const size = name => sections.get(name)?.size ?? 0

function symbol(name) {
    for (const line of sym.split(/\r?\n/)) {
        const fields = line.trim().split(/\s+/)
        if (fields.at(-1) === name) return parseInt(fields[0], 16)
    }
    throw new Error('Missing linker symbol: ' + name)
}

const resident = {
    text: size('.text'),
    const: size('.const'),
    data: size('.data'),
    bss: size('.bss'),
}

const overlays = {}
const codeSections = []
const dataSections = []

for (const [section, desc] of sections) {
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
        padding: desc.size - text - constants,
    }
    codeSections.push(section)
    dataSections.push(section + '_data')
}

const flashSections = [
    '.armstart', '.text', '.ARM.exidx', '.const', '.data',
    ...codeSections, ...dataSections,
].map(name => sections.get(name)).filter(s => s && s.size)

const flashPayload = flashSections.reduce((n, s) => n + s.size, 0)
const flashBegin = Math.min(...flashSections.map(s => s.lma))
const flashEnd = Math.max(...flashSections.map(s => s.lma + s.size))

const imemSections = [
    '.text', '.ARM.exidx', '.const', ...codeSections,
].map(name => sections.get(name)).filter(s => s && s.size)

const imemBegin = sections.get('.text').vma
const imemEnd = Math.max(...imemSections.map(s => s.vma + s.size))
const heapBegin = symbol('__heap_addr__')
const heapEnd = symbol('__heap_top__')
const stackBegin = symbol('__stack_bottom__')
const stackEnd = symbol('__stack_top__')

const imem = imemEnd - imemBegin
const dmem = heapBegin - sections.get('.data').vma

const flash = {
    payload: flashPayload,
    padding: flashEnd - flashBegin - flashPayload,
    total: flashEnd - flashBegin,
}

const sram = {
    imem,
    dmem,
    static: imem + dmem,
    heap: heapEnd - heapBegin,
    stack: stackEnd - stackBegin,
}

const auxiliary = {
    ccfg: size('.ccfg'),
    radio: size('.radio_firmware'),
}

fs.writeFileSync(
    'overlays.json',
    JSON.stringify({ resident, overlays, flash, sram, auxiliary }, null, 4) + '\n'
)
