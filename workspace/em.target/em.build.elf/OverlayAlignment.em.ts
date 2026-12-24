import '@$$emscript'
export const $U = $declare('MODULE')

export namespace em$meta {
    export function generate(names: readonly string[]) {
        const out = $outfile('em.build.elf/OverlayAlignment-gen.cpp')
        // LLD permits input section patterns inside OVERLAY, but no location counter assignments.
        for (const name of names) {
            out.addText(`asm(R"(
                .pushsection .overlay.${name}.text_end,"axR",%progbits
                .balign 4
                .popsection
                .pushsection .overlay.${name}.data_end,"awR",%progbits
                .balign 4
                .popsection
                .pushsection .overlay.${name}.bss_end,"awR",%nobits
                .balign 4
                .popsection
            )");\n`)
        }
        out.close()
    }
}

//>> ---- em$targ ---- <<//
