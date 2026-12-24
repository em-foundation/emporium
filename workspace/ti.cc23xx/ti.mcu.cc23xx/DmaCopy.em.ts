import '@$$emscript'
export const $U = $declare('MODULE')

import * as $R from '@ti.distro.cc23xx/REGS.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'

export namespace em$meta {
    export function em$construct() {
        IntrVec.em$meta.useIntr('DMA_DONE_COMB')
        IntrVec.em$meta.useIntr('CPUIRQ4')
    }
}

//>> ---- em$targ ---- <<//

// uDMA descriptor control fields.
const MODE_AUTO = 0x00000002
const MODE_MEM_SCATTER_GATHER = 0x00000004
const MODE_ALT_SELECT = 0x00000001
const DST_INC_32 = 0x80000000
const SRC_INC_32 = 0x08000000
const SIZE_32 = 0x22000000
const ARB_4 = 0x00008000
const ARB_16 = 0x00010000
const XFER_SIZE_MAX = 1024
const XFER_SIZE_S = 4

const CHANNEL = 6
const CHANNEL_MASK = 1 << CHANNEL
const DESC_WORDS = 4
const DESC = DESC_WORDS * CHANNEL
const MAX_TASKS = 8
const MAX_JOB_WORDS = MAX_TASKS * XFER_SIZE_MAX
const WORD_CONTROL = DST_INC_32 | SRC_INC_32 | SIZE_32
const DONE_IRQ = e$`DMA_DONE_COMB_IRQn`
const ERROR_IRQ = e$`CPUIRQ4_IRQn`

class ControlTable extends $vector<volatile_t<u32>> { $len = 64 }
class TaskTable extends $vector<volatile_t<u32>> { $len = MAX_TASKS * DESC_WORDS }

a$`aligned(1024)`
var control: ControlTable
var tasks: TaskTable

// This copier owns the controller's table and software channel 6.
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
    copyImpl(dst, src, size, false)
}

export function copyIdle(dst: u32, src: u32, size: u32): void {
    if (IntrVec.PRIMASK_get() != 0) {
        copy(dst, src, size)
        return
    }
    const idleCfg = $R.CLKCTL.IDLECFG.$$
    const errorRoute = $R.EVTSVT.CPUIRQ4SEL.$$
    $R.CLKCTL.IDLECFG.$$ = idleCfg & ~$R.CLKCTL_IDLECFG_MODE
    $R.EVTSVT.CPUIRQ4SEL.$$ = $R.EVTSVT_CPUIRQ4SEL_PUBID_DMA_ERR
    IntrVec.NVIC_clear(DONE_IRQ)
    IntrVec.NVIC_clear(ERROR_IRQ)
    IntrVec.NVIC_enable(DONE_IRQ)
    IntrVec.NVIC_enable(ERROR_IRQ)
    $R.DMA.DONEMASK.$$ |= CHANNEL_MASK
    copyImpl(dst, src, size, true)
    $R.DMA.DONEMASK.$$ &= ~CHANNEL_MASK
    IntrVec.NVIC_disable(DONE_IRQ)
    IntrVec.NVIC_disable(ERROR_IRQ)
    IntrVec.NVIC_clear(DONE_IRQ)
    IntrVec.NVIC_clear(ERROR_IRQ)
    $R.EVTSVT.CPUIRQ4SEL.$$ = errorRoute
    $R.CLKCTL.IDLECFG.$$ = idleCfg
}

export function DMA_DONE_COMB_isr$$() {
    $R.DMA.REQDONE.$$ = CHANNEL_MASK
}

export function CPUIRQ4_isr$$() {
    // Leave the error status latched for the waiting copy.
    IntrVec.NVIC_disable(ERROR_IRQ)
}

function copyImpl(dst: u32, src: u32, size: u32, idle: bool_t): void {
    if (((dst | src) & 3) == 0) {
        while (size >= 4) {
            let words = size >> 2
            if (words > MAX_JOB_WORDS) words = MAX_JOB_WORDS
            const bytes = words << 2
            copyWords(dst, src, words, idle)
            src += bytes
            dst += bytes
            size -= bytes
        }
    }
    if (size != 0) {
        e$`em::mem_copy((uint8_t*)dst, (const uint8_t*)src, size)`
    }
}

function copyWords(dst: u32, src: u32, words: u32, idle: bool_t): void {
    $R.DMA.CLEARCHANNELEN.$$ = CHANNEL_MASK
    $R.DMA.CLEARCHNLPRIALT.$$ = CHANNEL_MASK
    $R.DMA.REQDONE.$$ = CHANNEL_MASK
    if (words <= XFER_SIZE_MAX) {
        const last = (words - 1) << 2
        control[DESC] = src + last
        control[DESC + 1] = dst + last
        control[DESC + 2] = WORD_CONTROL | ARB_16 | MODE_AUTO | ((words - 1) << XFER_SIZE_S)
    } else {
        prepareChain(dst, src, words)
    }
    e$`__DMB()`
    $R.DMA.SETCHANNELEN.$$ = CHANNEL_MASK
    $R.DMA.SOFTREQ.$$ = CHANNEL_MASK
    if (idle) {
        waitIdle()
    } else {
        while (($R.DMA.SETCHANNELEN.$$ & CHANNEL_MASK) && !($R.DMA.ERROR.$$ & $R.DMA_ERROR_STATUS)) { }
    }
    if ($R.DMA.ERROR.$$ & $R.DMA_ERROR_STATUS) fail()
    e$`__DMB()`
    $R.DMA.REQDONE.$$ = CHANNEL_MASK
}

function waitIdle(): void {
    // A pending IRQ wakes WFI even while masked, closing the check/sleep race.
    IntrVec.PRIMASK_set(1)
    while (($R.DMA.SETCHANNELEN.$$ & CHANNEL_MASK) && !($R.DMA.ERROR.$$ & $R.DMA_ERROR_STATUS)) {
        e$`__DSB()`
        e$`__WFI()`
        IntrVec.PRIMASK_set(0)
        IntrVec.PRIMASK_set(1)
    }
    IntrVec.PRIMASK_set(0)
}

function prepareChain(dst: u32, src: u32, words: u32): void {
    let next: u32 = 0
    while (words != 0) {
        let count = words
        if (count > XFER_SIZE_MAX) count = XFER_SIZE_MAX
        const bytes = count << 2
        words -= count
        const mode = words == 0 ? MODE_AUTO : MODE_MEM_SCATTER_GATHER | MODE_ALT_SELECT
        tasks[next] = src + bytes - 4
        tasks[next + 1] = dst + bytes - 4
        tasks[next + 2] = WORD_CONTROL | ARB_16 | mode | ((count - 1) << XFER_SIZE_S)
        tasks[next + 3] = 0
        next += DESC_WORDS
        src += bytes
        dst += bytes
    }
    // The primary descriptor feeds one four-word task at a time to the alternate slot.
    control[DESC] = <u32>e$`&tasks[next - 1]`
    control[DESC + 1] = $R.DMA.ALTCTRL.$$ + ((DESC + DESC_WORDS - 1) << 2)
    control[DESC + 2] = WORD_CONTROL | ARB_4 | MODE_MEM_SCATTER_GATHER | ((next - 1) << XFER_SIZE_S)
}
