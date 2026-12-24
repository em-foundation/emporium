import '@$$emscript'
export const $U = $declare('MODULE')

import * as Overlay from '@overlay.demo/Overlay.em'
import * as Shared from '@overlay.demo/Shared.em'
import * as Stage1 from '@overlay.demo/Stage1.em'
import * as Stage2 from '@overlay.demo/Stage2.em'

export namespace em$meta {
    export function em$generate() {
        const out = $outfile('overlay.demo/MainP-gen.cpp')
        const useSram = $property('em.build.BootFlash', false)
        for (const name of ['stage1', 'stage2']) {
            const symbol = `__overlay_image_${name}[8]`
            if (useSram) out.addText(`extern "C" const uint32_t ${symbol};\n`)
            else out.addText(`static constexpr uint32_t ${symbol} = {};\n`)
        }
        out.close()
    }
}

//>> ---- em$targ ---- <<//

export function em$run() {
    Shared.write(3)
    Overlay.exec(e$`__overlay_image_stage1`, $cb(Stage1.run))
    Overlay.exec(e$`__overlay_image_stage2`, $cb(Stage2.run))
    printf`result: %d\n`(Shared.read())
    Overlay.exec(e$`__overlay_image_stage1`, $cb(Stage1.run))
}
