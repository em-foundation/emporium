import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as OverlayAlignment from '@em.build.elf/OverlayAlignment.em'

export type MemDesc = {
    orig: u32
    len: u32
}

export const MEM_NULL: MemDesc = { orig: 0, len: 0 }

type MemSegs = {
    dmem_flash: MemDesc
    imem_flash: MemDesc
    dmem_sram: MemDesc
    imem_sram: MemDesc
    lmem_sram: MemDesc
    cmem_sram: MemDesc
}

type XtraSeg = {
    name: string
    sect: string
    desc: MemDesc
}

let out = $outfile('linkcmd.ld')

export function em$configure() {
    $using(OverlayAlignment)
}

function descToString(mem_desc: MemDesc): string {
    return $sprintf('ORIGIN = 0x%08x, LENGTH = 0x%08x', mem_desc.orig, mem_desc.len)
}

function genXtraMems(xtra_segs: XtraSeg[]) {
    for (const xs of xtra_segs) {
        out.addText(`    ${xs.name} : ${descToString(xs.desc)}\n`)
    }
}

function genXtraSects(xtra_segs: XtraSeg[]) {
    for (const xs of xtra_segs) {
        out.addText(`    ${xs.sect} : { KEEP(*(${xs.sect})); } > ${xs.name}\n`)

    }
}

function genOverlays(names: readonly string[]) {
    if (names.length === 0) return
    out.addFrag(`
        |->     __overlay_run = ALIGN(ADDR(.const) + SIZEOF(.const), 4);
        |->     __overlay_flash = ALIGN(__data_load_start__ + SIZEOF(.data), 4);        
        |->     OVERLAY __overlay_run : AT(__overlay_flash) {
    `)
    for (const name of names) {
        out.addText(`        .${name} { *(.overlay.${name}.text .overlay.${name}.rodata) *(.overlay.${name}.text_end) }\n`)
    }
    out.addText('    } > IMEM\n')
}

function genOverlayImages(names: readonly string[]) {
    out.addText(`        . = ALIGN(., 4);\n`)
    out.addText(`        __overlay_images__ = .;\n`)
    for (const name of names) {
        out.addText(`        . = ALIGN(., 4);\n`)
        out.addText(`        __overlay_image_${name} = .;\n`)
        // text (including rodata)
        out.addText(`        LONG(LOADADDR(.${name}));\n`)
        out.addText(`        LONG(ADDR(.${name}));\n`)
        out.addText(`        LONG(SIZEOF(.${name}));\n`)
        // rodata
        out.addText(`        LONG(0); LONG(0); LONG(0);\n`)
        // data
        out.addText(`        LONG(LOADADDR(.${name}_data));\n`)
        out.addText(`        LONG(ADDR(.${name}_data));\n`)
        out.addText(`        LONG(SIZEOF(.${name}_data));\n`)
        // bss
        out.addText(`        LONG(0);\n`)
        out.addText(`        LONG(ADDR(.${name}_bss));\n`)
        out.addText(`        LONG(SIZEOF(.${name}_bss));\n`)
    }
}

function genWritableOverlays(names: readonly string[], kind: 'data' | 'bss', loadAddr: string) {
    const runAddr = `__overlay_${kind}_run`
    out.addText(`    ${runAddr} = ALIGN(ADDR(.${kind}) + SIZEOF(.${kind}), 8);\n`)
    out.addText(`    OVERLAY ${runAddr} : AT(${loadAddr}) {\n`)
    for (const name of names) {
        out.addText(`        .${name}_${kind} { *(.overlay.${name}.${kind}) *(.overlay.${name}.${kind}_end) }\n`)
    }
    out.addText('    } > DMEM\n')
    out.addText(`    __overlay_${kind}_end = ALIGN(., 8);\n`)
}

function genInitArray() {
    out.addFrag(`
        |->         . = ALIGN(., 4);
        |->         __init_array_start = .;
        |->         KEEP(*(SORT_BY_INIT_PRIORITY(.init_array.*)))
        |->         KEEP(*(.init_array))
        |->         __init_array_end = .;
    `)
}

export function genScript(mem_segs: MemSegs, xtra_segs: XtraSeg[] = [], options: { initArray?: boolean, minFlashStack?: u32 } = {}) {
    const use_sram = $property('em.build.BootFlash', false)
    if (!use_sram) {
        const stack_top = $sprintf('0x%08x', mem_segs.dmem_flash.orig + mem_segs.dmem_flash.len)
        out.addFrag(`
            |-> MEMORY {
            |->     DMEM : ${descToString(mem_segs.dmem_flash)}
            |->     IMEM : ${descToString(mem_segs.imem_flash)}
        `)
        genXtraMems(xtra_segs)
        out.addFrag(`
            |-> }
            |-> 
            |-> SECTIONS {
            |-> 
            |->      __boot_flag__ = 0;
            |-> 
            |->     .intvec : {
            |->          KEEP(*(.intvec))
            |->     } > IMEM
            |-> 
            |->     .text : {
            |->          *(.start)
            |->          *(.text .text.*)
            |->          . = ALIGN(., 4);
            |->     } > IMEM
            |-> 
            |->     .ARM.exidx : { *(.ARM.exidx .ARM.exidx.*) } > IMEM
            |-> 
            |->     .const : {
            |->         *(.rodata .rodata.* .constdata .constdata.*)
        `)
        if (options.initArray) genInitArray()
        out.addFrag(`
            |->         . = ALIGN(., 4);
            |->     } > IMEM
            |-> 
            |->     __data_load_start__ = ALIGN(., 4);
            |-> 
            |->     .data : AT(__data_load_start__) {
            |->         *(.data .data.* .sdata .sdata.*)
            |->         . = ALIGN(., 4);
            |->     } > DMEM
            |-> 
            |->     .bss (NOLOAD): {
            |->         *(.bss .bss.*)
            |->         *(.sbss .sbss.*)
            |->         . = ALIGN(., 4);
            |->     } > DMEM
            |-> 
        `)
        genXtraSects(xtra_segs)
        out.addFrag(`
            |-> 
            |->     __bss_addr__ = ADDR(.bss);
            |->     __bss_size__ = SIZEOF(.bss) / 4;
            |->     __code_addr__ = ADDR(.text);
            |->     __code_copy_addr__ = __code_addr__;
            |->     __data_addr__ = ADDR(.data);
            |->     __data_load__ = LOADADDR(.data);
            |->     __data_size__ = SIZEOF(.data) / 4;
            |->     __code_load__ = ~0;
            |->     __code_size__ = ~0;
            |->     __heap_addr__ = ADDR(.bss) + SIZEOF(.bss);
            |->     __stack_top__ = ${stack_top};
            |->     __heap_top__ = (__heap_addr__ + (__stack_top__ - __heap_addr__) / 2) & ~3;
            |->     __stack_bottom__ = __heap_top__;            
            |->     __global_pointer__ = __data_addr__ + ((__bss_size__ + __data_size__)) / 2;
            |->     __global_pointer$ = __global_pointer__;
            |-> }
        `)
        if (options.minFlashStack) {
            out.addText(`ASSERT(__stack_top__ - __heap_addr__ >= ${options.minFlashStack}, "Insufficient RAM for minimum stack")\n`)
        }
    } else {
        // use_sram
        const overlayNames: string[] = []
        const prefix = 'em.overlay.'
        for (const key of Object.keys($property).sort()) {
            if (!key.startsWith(prefix)) continue
            const name = key.slice(prefix.length)
            const buckets = $property(key, '')
            overlayNames.push(name)
        }
        const stack_top = $sprintf('0x%08x', mem_segs.dmem_sram.orig + mem_segs.dmem_sram.len)
        const code_copy = mem_segs.cmem_sram.len == 0 ? mem_segs.imem_sram : mem_segs.cmem_sram
        const code_copy_addr = $sprintf('0x%08x', code_copy.orig)
        out.addFrag(`
            |-> MEMORY {
            |->     DMEM : ${descToString(mem_segs.dmem_sram)}
            |->     IMEM : ${descToString(mem_segs.imem_sram)}
            |->     LMEM : ${descToString(mem_segs.lmem_sram)}
        `)
        genXtraMems(xtra_segs)
        out.addFrag(`
            |-> }
            |-> 
            |-> SECTIONS {
            |->  
            |->      __boot_flag__ = 0;
            |-> 
            |->     .armstart : {
            |->         KEEP(*(.start_vec))
            |->         KEEP(*(.start))
            |->     } > LMEM
            |->  
            |->     .text : {
            |->          KEEP(*(.intvec))
            |->          *(.text .text.*)
            |->         . = ALIGN(., 4);
            |->     } > IMEM AT > LMEM
            |-> 
            |->     .ARM.exidx : { *(.ARM.exidx .ARM.exidx.*) } > IMEM AT > LMEM
            |->  
            |->     __const_load_start__ = (ALIGN(LOADADDR(.text) + SIZEOF(.text) + SIZEOF(.ARM.exidx), 4));
            |-> 
            |->     .const : AT(__const_load_start__) {
            |->         *(.rodata .rodata.* .constdata .constdata.*)
        `)
        genOverlayImages(overlayNames)
        if (options.initArray) genInitArray()
        out.addFrag(`
            |->         . = ALIGN(., 4);
            |->     } > IMEM
            |->  
            |->     __data_load_start__ = (ALIGN(LOADADDR(.const) + SIZEOF(.const), 4));
            |-> 
            |->     .data : AT(__data_load_start__) {
            |->         *(.data .data.* .sdata .sdata.*)
            |->         . = ALIGN(., 4);
            |->     } > DMEM
            |-> 
        `)
        if (overlayNames.length > 0) {
            OverlayAlignment.em$meta.generate(overlayNames)
            genOverlays(overlayNames)
            const lastCodeSection = `.${overlayNames[overlayNames.length - 1]}`
            out.addText(`    __overlay_data_flash = ALIGN(LOADADDR(${lastCodeSection}) + SIZEOF(${lastCodeSection}), 8);\n`)
            genWritableOverlays(overlayNames, 'data', '__overlay_data_flash')
        }
        const bssAddr = overlayNames.length > 0 ? ' __overlay_data_end' : ''
        out.addFrag(`
            |->     .bss${bssAddr} (NOLOAD): {
            |->         *(.bss .bss.*)
            |->         *(.sbss .sbss.*)
            |->         . = ALIGN(., 4);
            |->     } > DMEM
        `)
        if (overlayNames.length > 0) {
            genWritableOverlays(overlayNames, 'bss', '__overlay_bss_run')
        }
        const heapAddr = overlayNames.length > 0 ? '__overlay_bss_end' : 'ADDR(.bss) + SIZEOF(.bss)'
        genXtraSects(xtra_segs)
        out.addFrag(`
            |->  
            |->     __bss_addr__ = ADDR(.bss);
            |->     __bss_size__ = SIZEOF(.bss) / 4;
            |->     __code_addr__ = ADDR(.text);
            |->     __code_copy_addr__ = ${code_copy_addr};
            |->     __data_addr__ = ADDR(.data);
            |->     __data_load__ = LOADADDR(.data);
            |->     __data_size__ = SIZEOF(.data) / 4;
            |->     __code_load__ = LOADADDR(.text);
            |->     __code_size__ = ((__data_load_start__ - __code_load__) / 4);
            |->     __heap_addr__ = ${heapAddr};
            |->     __stack_top__ = ${stack_top};
            |->     __heap_top__ = (__heap_addr__ + (__stack_top__ - __heap_addr__) / 2) & ~3;
            |->     __stack_bottom__ = __heap_top__;            
            |-> }
        `)
    }
    out.close()
}
