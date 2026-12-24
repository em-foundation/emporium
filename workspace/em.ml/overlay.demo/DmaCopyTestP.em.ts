import '@$$emscript'
export const $U = $declare('MODULE')

import * as DmaCopy from '@ti.mcu.cc23xx/DmaCopy.em'
import * as Mem from '@em.utils/Mem.em'

const WORDS = 1025
const source = $table<u32>()

export namespace em$meta {
    export function em$construct() {
        for (let i = 0; i < WORDS; i++) {
            source.$$add(0x01020300 + i)
        }
    }
}

//>> ---- em$targ ---- <<//

const BYTES = WORDS * 4

class Buffer extends $vector<volatile_t<u32>> { $len = WORDS }
var destination: Buffer

export function em$run(): void {
    const dst = <u32>e$`&destination[0]`
    const src = <u32>e$`&source[0]`
    DmaCopy.init()

    $['%%c+']
    DmaCopy.copy(dst, src, BYTES)
    $['%%c-']
    const dmaMatch = matchesSource()

    for (const i of $range(WORDS)) destination[i] = 0

    $['%%d+']
    Mem.cpy(dst, src, BYTES)
    $['%%d-']
    const cpuMatch = matchesSource()

    printf`DMA copy: %s\n`(dmaMatch ? t$`PASS` : t$`FAIL`)
    printf`CPU copy: %s\n`(cpuMatch ? t$`PASS` : t$`FAIL`)
}

function matchesSource(): bool_t {
    for (const i of $range(WORDS)) {
        if (destination[i] != source[i]) return false
    }
    return true
}
