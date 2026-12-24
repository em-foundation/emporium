import '@$$emscript'
export const $U = $declare('MODULE')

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
