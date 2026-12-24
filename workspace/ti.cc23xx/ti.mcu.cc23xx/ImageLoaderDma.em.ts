import '@$$emscript'
export const $U = $declare('MODULE', ImageLoaderI)

import * as Heap from '@em.utils/Heap.em'
import * as ImageLoaderI from '@em.overlay/ImageLoaderI.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

const XFER_SIZE_MAX = 1024
const DESC_WORDS = 4
const DESC_BYTES = DESC_WORDS * 4

export function prepare(image: $$<ImageLoaderI.ImageDesc>): opaq_t {
    const count =
        taskCount(image.$$.text.size) +
        taskCount(image.$$.rodata.size) +
        taskCount(image.$$.data.size) +
        taskCount(image.$$.bss.size)
    const handle = Heap.malloc(4 + count * DESC_BYTES)
    e$`*((uint32_t*)handle) = count`
    return handle
}

export function load(handle: opaq_t): void {
}

function taskCount(size: u32): u32 {
    const words = size >> 2
    return (words + XFER_SIZE_MAX - 1) / XFER_SIZE_MAX
}
