import * as Fs from 'fs'

import em from '../../em.core/em.lang/emscript'

const TYPE_SET = new Set<string>([
    'AXONS',
    'CACHE',
    'CCM',
    'CLOCK',
    'CRACEN',
    'CRACENCORE',
    'ECB',
    'FICR',
    'GPIO',
    'GPIOTE',
    'GRTC',
    'I2S',
    'MEMCONF',
    'PDM',
    'POWER',
    'RADIO',
    'RRAMC',
    'REGULATORS',
    'RESET',
    'SPU',
    'TDM',
    'TAMPC',
    'TIMER',
    'UART',
    'UARTE',
    'USBHS',
    'USBHSCORE',
    'VREGUSB',
    'VPR'
])

type Field = {
     name: string
     type: string
     dim: string
}

function normalizeType(raw: string): string {
     return raw
         .replace(/^NRF_/, '')
         .replace(/_Type$/, '')
}

function parseStructFields(segment: string): Array<Field> {
     const fields = new Array<Field>()

     for (const original of segment.split('\n')) {
         let ln = original
             .replace(/\/\*.*?\*\//g, '')
             .replace(/^\s+/, '')
             .replace(/\s+$/, '')
         if (!ln) continue

         ln = ln
             .replace(/^__(IOM|OM|IM|IO)\s+/, '')
             .replace(/^volatile\s+/, '')

         const m = ln.match(/^(\w+)\s+(\w+)(?:\[(\d+)\])?\s*;/)
         if (!m) continue

         const rawType = m[1] == 'uint32_t'
             ? '$Reg'
             : normalizeType(m[1]) + '_t'
         fields.push({
             name: m[2],
             type: rawType,
             dim: m[3] ?? '',
         })
     }

     return fields
}

function parseStructs(path: string): Map<string, Array<Field>> {
     const text = Fs.readFileSync(path, 'utf-8')
     const markers = Array.from(text.matchAll(
         /\/\* ={3,}\s*(?:Struct|Struct|Peripheral)\s+(\w+)\s*={3,}/g
     ))
     const structs = new Map<string, Array<Field>>()

     for (let i = 0; i < markers.length; i++) {
         const name = markers[i][1]
         if (!TYPE_SET.has(name.split('_')[0])) continue

         const start = markers[i].index! + markers[i][0].length
         const end = i + 1 < markers.length
             ? markers[i + 1].index!
             : text.length
         structs.set(name, parseStructFields(text.substring(start, end)))
     }

     return structs
}

function parseConstants(path: string): Map<string, string> {
     const text = Fs.readFileSync(path, 'utf-8')
     const constants = new Map<string, string>()

     for (const ln of text.split(/\r?\n/)) {
         const m = ln.match(/^\s*#define\s+(\w+)\s+\(([^)]+)\)/)
         if (!m) continue

         const name = m[1]
         const base = name.substring(0, name.indexOf('_'))
         if (!TYPE_SET.has(base)) continue
         constants.set(name, m[2].trim())
     }

     return constants
}

const INSTS = [
    ['APPLICATION_ICACHE', 'CACHE'],
    ['AXONS', 'AXONS'],
    ['CCM00', 'CCM'],
    ['CLOCK', 'CLOCK'],
    ['CRACEN', 'CRACEN'],
    ['CRACENCORE', 'CRACENCORE'],
    ['ECB00', 'ECB'],
    ['FICR', 'FICR'],
    ['GPIOTE20', 'GPIOTE'],
    ['GRTC', 'GRTC'],
    ['I2S', 'I2S'],
    ['MEMCONF', 'MEMCONF'],
    ['POWER', 'POWER'],
    ['P0', 'GPIO'],
    ['P1', 'GPIO'],
    ['P2', 'GPIO'],
    ['P3', 'GPIO'],
    ['RADIO', 'RADIO'],
    ['RRAMC', 'RRAMC'],
    ['REGULATORS', 'REGULATORS'],
    ['RESET', 'RESET'],
    ['TAMPC', 'TAMPC'],
    ['TDM', 'TDM'],
    ['TIMER20', 'TIMER'],
    ['UARTE30', 'UARTE'],
    ['USBHS', 'USBHS'],
    ['VREGUSB', 'VREGUSB'],
    ['VPR00', 'VPR'],
]
const INDICIES = [
    ['P', 'GPIO'],
]

let meta = em.$outfile('REGS.em.ts')

// ---- main ---- //

const l15Structs = parseStructs('inc/nrf54l05_types.h')
const lm20Structs = parseStructs('inc/nrf54lm20b_types.h')
const l15Constants = parseConstants('inc/nrf54l05_types.h')
const lm20Constants = parseConstants('inc/nrf54lm20b_types.h')
let incompatibleDeclarationCount = 0
let layoutDifferenceCount = 0

meta.addText(`import em from '@$$emscript'\n`)
meta.addText(`export const $U = em.$declare('COMPOSITE')\n`)

const names = new Array<string>()
for (const name of l15Structs.keys()) names.push(name)
for (const name of lm20Structs.keys()) {
    if (!l15Structs.has(name)) names.push(name)
}

for (const sname of names) {
    const l15 = l15Structs.get(sname)
    const lm20 = lm20Structs.get(sname)
    const merged = new Array<Field>()
    const byName = new Map<string, Field>()

    for (const field of l15 ?? lm20 ?? []) {
        merged.push(field)
        byName.set(field.name, field)
    }

    for (const field of lm20 ?? []) {
        const existing = byName.get(field.name)
        if (!existing) {
            merged.push(field)
            byName.set(field.name, field)
            continue
        }
        if (existing.type != field.type || existing.dim != field.dim) {
            if (existing.name.startsWith('RESERVED') && field.name.startsWith('RESERVED')) {
                layoutDifferenceCount++
                console.log(
                    `REGS LAYOUT-ONLY DIFFERENCE: ${sname}.${field.name} ` +
                    `(L15=${existing.type}${existing.dim ? `[${existing.dim}]` : ''}, ` +
                    `LM20=${field.type}${field.dim ? `[${field.dim}]` : ''})`
                )
                continue
            }
            incompatibleDeclarationCount++
            console.log(
                `INCOMPATIBLE REGS DECLARATION: ${sname}.${field.name}; ` +
                `(L15=${existing.type}${existing.dim ? `[${existing.dim}]` : ''}, ` +
                `LM20=${field.type}${field.dim ? `[${field.dim}]` : ''}; ` +
                `preserving the L15 declaration in REGS.em.ts)`
            )
            continue
        }
    }

    meta.genTitle(sname)
    meta.print('export interface %1_t {\n%+', sname)
    for (const field of merged) {
        if (field.dim) {
            meta.print('%t%1: dim_t<%2, %3>\n', field.name, field.type, field.dim)
        } else {
            meta.print('%t%1: %2\n', field.name, field.type)
        }
    }
    meta.print('%-}\n')
}

meta.genTitle('CONSTANTS')
const constants = new Array<string>()
for (const name of l15Constants.keys()) constants.push(name)
for (const name of lm20Constants.keys()) {
    if (!l15Constants.has(name)) constants.push(name)
}
for (const name of constants) {
    const l15 = l15Constants.get(name)
    const lm20 = lm20Constants.get(name)
    if (l15 && lm20 && l15 != lm20) {
        console.log(
            `REGS CONSTANT CONFLICT: ${name} ` +
            `(L15=${l15}, LM20=${lm20}; native header supplies the build-specific value)`
        )
    }
    meta.print("export const %1: any = '%2'\n", name, l15 ?? lm20 ?? '0')
}

meta.genTitle('INSTANCES')
for (const [iname, itype] of INSTS) {
    meta.print('export const %1 = {} as %2_t\n', iname, itype)
}
meta.genTitle('INDICIES')
for (const [iname, itype] of INDICIES) {
    meta.print('export const %1 = [] as %2_t[]\n', iname, itype)
}
console.log(
    `REGS UNION SUMMARY: ${l15Structs.size} L15 structures, ` +
    `${lm20Structs.size} LM20 structures, ` +
    `${layoutDifferenceCount} layout-only differences, ` +
    `${incompatibleDeclarationCount} incompatible declarations`
)
meta.close()
