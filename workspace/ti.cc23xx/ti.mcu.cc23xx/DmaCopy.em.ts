import '@$$emscript'
export const $U = $declare('MODULE')

import * as $R from '@ti.distro.cc23xx/REGS.em'
import * as Dma from '@ti.mcu.cc23xx/Dma.em'

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

const CHANNEL = 6
const CHANNEL_MASK = 1 << CHANNEL
const DESC = 4 * CHANNEL
const WORD_CONTROL = Dma.DST_INC_32 | Dma.SRC_INC_32 | Dma.SIZE_32 | Dma.ARB_16 | Dma.MODE_AUTO

class ControlTable extends $vector<volatile_t<u32>> { $len = 64 }

a$`aligned(1024)`
var control: ControlTable

// This polling implementation owns the controller's table and software channel 6.
export function init(): void {
    $R.CLKCTL.CLKENSET0.$$ = $R.CLKCTL_CLKENSET0_DMA
    $R.DMA.CLEARCHANNELEN.$$ = CHANNEL_MASK
    $R.DMA.CLEARCHNLPRIALT.$$ = CHANNEL_MASK
    $R.DMA.CLEARBURST.$$ = CHANNEL_MASK
    $R.DMA.SETREQMASK.$$ = CHANNEL_MASK
    $R.DMA.DONEMASK.$$ &= ~CHANNEL_MASK
    $R.DMA.REQDONE.$$ = CHANNEL_MASK
    $R.DMA.ERROR.$$ = $R.DMA_ERROR_STATUS
    $R.DMA.CTRL.$$ = <u32>e$`&control[0]`
    $R.DMA.CFG.$$ |= $R.DMA_CFG_MASTERENABLE
}

// Copy non-overlapping memory. Call init once before using the copier.
export function copy(dst: u32, src: u32, size: u32): void {
    if (((dst | src) & 3) == 0) {
        while (size >= 4) {
            let words = size >> 2
            if (words > Dma.XFER_SIZE_MAX) words = Dma.XFER_SIZE_MAX
            const bytes = words << 2
            copyWords(dst, src, words, bytes)
            src += bytes
            dst += bytes
            size -= bytes
        }
    }
    if (size != 0) {
        e$`em::mem_copy((uint8_t*)dst, (const uint8_t*)src, size)`
    }
}

function copyWords(dst: u32, src: u32, words: u32, bytes: u32): void {
    $R.DMA.CLEARCHANNELEN.$$ = CHANNEL_MASK
    $R.DMA.REQDONE.$$ = CHANNEL_MASK
    control[DESC] = src + bytes - 4
    control[DESC + 1] = dst + bytes - 4
    control[DESC + 2] = WORD_CONTROL | ((words - 1) << Dma.XFER_SIZE_S)
    e$`__DMB()`
    $R.DMA.SETCHANNELEN.$$ = CHANNEL_MASK
    $R.DMA.SOFTREQ.$$ = CHANNEL_MASK
    while ((control[DESC + 2] & Dma.MODE_M) != Dma.MODE_STOP) {
        if ($R.DMA.ERROR.$$ & $R.DMA_ERROR_STATUS) fail()
    }
    if ($R.DMA.ERROR.$$ & $R.DMA_ERROR_STATUS) fail()
    e$`__DMB()`
    $R.DMA.REQDONE.$$ = CHANNEL_MASK
}
