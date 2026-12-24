import '@$$emscript'
export const $U = $declare('INTERFACE')

export class SectionDesc extends $struct {
    src: u32
    dst: u32
    size: u32
}

export class ImageDesc extends $struct {
    text: SectionDesc
    rodata: SectionDesc
    data: SectionDesc
    bss: SectionDesc
}

export interface em$meta { }

export interface $I {
    em$meta: em$meta
    prepare(image: $$<ImageDesc>): opaq_t
    load(handle: opaq_t): void
}