import '@$$emscript'
export const $U = $declare('MODULE', ImageLoaderI)

import * as $R from '@ti.distro.cc23xx/REGS.em'
import * as Heap from '@em.utils/Heap.em'
import * as ImageLoaderI from '@em.overlay/ImageLoaderI.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as T from '@em.overlay/ImageLoaderTypes.em'

export namespace em$meta {
    export function em$construct() {
        IntrVec.em$meta.useIntr('DMA_DONE_COMB')
        IntrVec.em$meta.useIntr('CPUIRQ4')
    }
}

//>> ---- em$targ ---- <<//

const ARB_4 = 0x00008000
const ARB_16 = 0x00010000
const CHANNEL = 6
const CHANNEL_MASK = 1 << CHANNEL
const DESC_WORDS = 4
const DESC_BYTES = DESC_WORDS * 4
const DESC = CHANNEL * DESC_WORDS
const DONE_IRQ = e$`DMA_DONE_COMB_IRQn`
const DST_INC_32 = 0x80000000
const ERROR_IRQ = e$`CPUIRQ4_IRQn`
const MODE_ALT_SELECT = 0x00000001
const MODE_AUTO = 0x00000002
const MODE_MASK = 0x00000007
const MODE_MEM_SCATTER_GATHER = 0x00000004
const SIZE_32 = 0x22000000
const SRC_INC_32 = 0x08000000
const SRC_INC_NONE = 0x0C000000
const WORD_CONTROL = DST_INC_32 | SRC_INC_32 | SIZE_32
const XFER_SIZE_MAX = 1024
const XFER_SIZE_S = 4

class ControlTable extends $vector<volatile_t<u32>> { $len = 64 }

a$`aligned(1024)`
var control: ControlTable
var zero: u32 = 0

export function load(handle: opaq_t): void {
    const plan = $cast2<ptr_t<u32>>($cast2<u32>(handle))
    if (plan[2] == 0) return
    setupHardware()
    const idle = IntrVec.PRIMASK_get() == 0
    const idle_cfg = $R.CLKCTL.IDLECFG.$$
    const error_route = $R.EVTSVT.CPUIRQ4SEL.$$
    if (idle) {
        $R.CLKCTL.IDLECFG.$$ = idle_cfg & ~$R.CLKCTL_IDLECFG_MODE
        $R.EVTSVT.CPUIRQ4SEL.$$ = $R.EVTSVT_CPUIRQ4SEL_PUBID_DMA_ERR
        IntrVec.NVIC_clear(DONE_IRQ)
        IntrVec.NVIC_clear(ERROR_IRQ)
        IntrVec.NVIC_enable(DONE_IRQ)
        IntrVec.NVIC_enable(ERROR_IRQ)
        $R.DMA.DONEMASK.$$ |= CHANNEL_MASK
    }
    for (const i of $range(DESC_WORDS)) {
        control[DESC + i] = plan[i]
    }
    if ((plan[2] & MODE_MASK) == MODE_MEM_SCATTER_GATHER) {
        control[DESC + 1] = $R.DMA.ALTCTRL.$$ + ((DESC + DESC_WORDS - 1) << 2)
    }
    e$`__DMB()`
    $R.DMA.SETCHANNELEN.$$ = CHANNEL_MASK
    $R.DMA.SOFTREQ.$$ = CHANNEL_MASK
    if (idle) {
        waitIdle()
        $R.DMA.DONEMASK.$$ &= ~CHANNEL_MASK
        IntrVec.NVIC_disable(DONE_IRQ)
        IntrVec.NVIC_disable(ERROR_IRQ)
        IntrVec.NVIC_clear(DONE_IRQ)
        IntrVec.NVIC_clear(ERROR_IRQ)
        $R.EVTSVT.CPUIRQ4SEL.$$ = error_route
        $R.CLKCTL.IDLECFG.$$ = idle_cfg
    } else {
        while (($R.DMA.SETCHANNELEN.$$ & CHANNEL_MASK) && !($R.DMA.ERROR.$$ & $R.DMA_ERROR_STATUS)) { }
    }
    if ($R.DMA.ERROR.$$ & $R.DMA_ERROR_STATUS) fail()
    e$`__DMB()`
    $R.DMA.REQDONE.$$ = CHANNEL_MASK
    e$`__DSB()`
    e$`__ISB()`
}

export function prepare(image: $$<T.ImageDesc>): opaq_t {
    const text_count = taskCount(image.$$.text.size)
    const rodata_count = taskCount(image.$$.rodata.size)
    const data_count = taskCount(image.$$.data.size)
    const bss_count = taskCount(image.$$.bss.size)
    const count = text_count + rodata_count + data_count + bss_count
    if (count > XFER_SIZE_MAX / DESC_WORDS) fail()
    const chained = count > 1
    const num_desc = chained ? count + 1 : 1
    const handle = Heap.malloc(num_desc * DESC_BYTES)
    const base = $cast2<u32>(handle)
    const plan = $cast2<ptr_t<u32>>(base)
    if (count == 0) {
        for (const i of $range(DESC_WORDS)) plan[i] = 0
        return handle
    }
    // Populate the task descriptors.
    let next = chained ? DESC_WORDS : 0
    next = prepareSection(plan, next, $$(image.$$.text), false)
    next = prepareSection(plan, next, $$(image.$$.rodata), false)
    next = prepareSection(plan, next, $$(image.$$.data), false)
    next = prepareSection(plan, next, $$(image.$$.bss), true)
    // Terminate the chain.
    plan[next - 2] = (plan[next - 2] & ~MODE_MASK) | MODE_AUTO
    // Construct the primary descriptor for a chained transfer.
    if (chained) {
        plan[0] = base + (next - 1) * 4
        plan[1] = 0
        plan[2] = WORD_CONTROL | ARB_4 | MODE_MEM_SCATTER_GATHER | ((count * DESC_WORDS - 1) << XFER_SIZE_S)
        plan[3] = 0
    }
    return handle
}

export function startup(): void { }

export function CPUIRQ4_isr$$() {
    IntrVec.NVIC_disable(ERROR_IRQ)
}

export function DMA_DONE_COMB_isr$$() {
    $R.DMA.REQDONE.$$ = CHANNEL_MASK
}

// Private helpers.

function prepareSection(plan: ptr_t<u32>, next: u32, section: $$<T.SectionDesc>, clear: bool_t): u32 {
    let src = clear ? <u32>e$`&zero` : section.$$.src
    let dst = section.$$.dst
    let words = section.$$.size >> 2
    const control = DST_INC_32 | SIZE_32 | (clear ? SRC_INC_NONE : SRC_INC_32)
    const mode = MODE_MEM_SCATTER_GATHER | MODE_ALT_SELECT
    while (words != 0) {
        const count = words > XFER_SIZE_MAX ? XFER_SIZE_MAX : words
        const bytes = count << 2
        plan[next] = clear ? src : src + bytes - 4
        plan[next + 1] = dst + bytes - 4
        plan[next + 2] = control | ARB_16 | mode | ((count - 1) << XFER_SIZE_S)
        plan[next + 3] = 0
        next += DESC_WORDS
        if (!clear) src += bytes
        dst += bytes
        words -= count
    }
    return next
}

function setupHardware(): void {
    $R.CLKCTL.CLKENSET0.$$ = $R.CLKCTL_CLKENSET0_DMA
    e$`__DSB()`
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

function taskCount(size: u32): u32 {
    return ((size >> 2) + XFER_SIZE_MAX - 1) / XFER_SIZE_MAX
}

function waitIdle(): void {
    IntrVec.PRIMASK_set(1)
    while (($R.DMA.SETCHANNELEN.$$ & CHANNEL_MASK) && !($R.DMA.ERROR.$$ & $R.DMA_ERROR_STATUS)) {
        e$`__DSB()`
        e$`__WFI()`
        IntrVec.PRIMASK_set(0)
        IntrVec.PRIMASK_set(1)
    }
    IntrVec.PRIMASK_set(0)
}