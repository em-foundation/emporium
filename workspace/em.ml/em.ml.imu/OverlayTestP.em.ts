import '@$$emscript'
export const $U = $declare('MODULE')

import * as DecoderStage from '@em.ml.imu/DecoderStage.em'
import * as EncoderStage from '@em.ml.imu/EncoderStage.em'
import * as State from '@em.ml.imu/OverlayState.em'
import * as MathF32 from '@em.utils/MathF32.em'
import * as Overlay from '@overlay.demo/Overlay.em'
import * as DmaCopy from '@ti.mcu.cc23xx/DmaCopy.em'

const use_sram = $config<bool_t>(false)

export namespace em$meta {
    export function em$construct() {
        use_sram.$$val = $property('em.build.BootFlash', false)
    }

    export function em$generate() {
        const out = $outfile('em.ml.imu/OverlayTestP-gen.cpp')
        const useSram = $property('em.build.BootFlash', false)
        for (const name of ['encoder', 'decoder']) {
            const symbol = `__overlay_image_${name}[8]`
            if (useSram) out.addText(`extern "C" const uint32_t ${symbol};\n`)
            else out.addText(`static constexpr uint32_t ${symbol} = {};\n`)
        }
        out.close()
    }
}

//>> ---- em$targ ---- <<//

export function em$run() {
    let inputs = State.inputView()
    for (const i of $range(State.INPUTS)) inputs[i] = 0.0

    if (use_sram) DmaCopy.init()

    $['%%a+']
    Overlay.exec(e$`__overlay_image_encoder`, $cb(EncoderStage.run), $cb(DmaCopy.copyIdle))
    Overlay.exec(e$`__overlay_image_decoder`, $cb(DecoderStage.run), $cb(DmaCopy.copyIdle))
    $['%%a-']

    MathF32.println(State.getScore())
}
