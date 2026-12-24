import '@$$emscript'
export const $U = $declare('MODULE')

export type Copier = cb_t<[dst: u32, src: u32, size: u32]>
export type Entry = cb_t<[]>

export const trace_copies = $config<bool_t>(true)

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

function cpuCopy(dst: u32, src: u32, size: u32): void {
    e$`em::mem_copy((uint8_t*)dst, (const uint8_t*)src, size)`
}

export function exec(image: ptr_t<const_t<u32>>, entry: Entry, copy: Copier = $cb(cpuCopy)): void {
    // Code and data each use source, destination, and word count. BSS uses destination and word count.
    const codeWords = image[2]
    const dataWords = image[5]
    const bssWords = image[7]
    const trace = trace_copies && (codeWords != 0 || dataWords != 0 || bssWords != 0)
    if (trace) {
        $['%%c+']
    }
    if (codeWords != 0) {
        copy(image[1], image[0], codeWords * 4)
    }
    if (dataWords != 0) {
        copy(image[4], image[3], dataWords * 4)
    }
    if (bssWords != 0) {
        e$`em::mem_set((uint8_t*)image[6], 0, bssWords * 4)`
    }
    if (codeWords != 0) {
        e$`
#if defined(__EM_ARCH_arm__)
        __DSB();
        __ISB();
#endif
`
    }
    if (trace) {
        $['%%c-']
    }
    entry()
}
