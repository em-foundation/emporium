import '@$$emscript'
export const $U = $declare('MODULE')

export type Adr = u16

const top = $config<Adr>(0)

export namespace em$meta {
    export function alloc(size: u16): Adr {
        const adr = top.$$val
        top.$$val += size
        return adr
    }
    export function size(): Adr {
        return top.$$val
    }
}

//>> ---- em$targ ---- <<//

e$`extern "C" uint32_t __heap_addr__`
e$`extern "C" uint32_t __heap_top__`

var next: u32 = top

export function base(): opaq_t {
    return <opaq_t>(e$`&__heap_addr__`)
}

export function capacity(): u32 {
    return <u32>e$`(uintptr_t)&__heap_top__ - (uintptr_t)&__heap_addr__`
}

export function em$startup() {
    if (next > capacity()) fail()
}

export function malloc(size: u32): opaq_t {
    const adr = (next + 3) & ~3
    const limit = capacity()
    if (adr > limit || size > limit - adr) fail()
    next = adr + size
    return <opaq_t>(e$`adr + (uint8_t*)(&__heap_addr__)`)
}

export function opaq(a: Adr): opaq_t {
    return <opaq_t>(e$`a + (uint8_t*)(&__heap_addr__)`)
}

export function remaining(): u32 {
    return capacity() - next
}

export function size(): Adr {
    return top
}

export function used(): u32 {
    return next
}
