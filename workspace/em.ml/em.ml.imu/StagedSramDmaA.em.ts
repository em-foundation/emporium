import '@$$emscript'
export const $U = $declare('MODULE', ActivityI)

import * as ActivityI from '@em.mark/ActivityI.em'
import * as DecoderStage from '@em.ml.imu/DecoderStage.em'
import * as EncoderStage from '@em.ml.imu/EncoderStage.em'
import * as State from '@em.ml.imu/OverlayState.em'
import * as Overlay from '@overlay.demo/Overlay.em'
import * as DmaCopy from '@ti.mcu.cc23xx/DmaCopy.em'

export const light_idle = $config<bool_t>(false)

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

e$`extern "C" const uint32_t __overlay_image_encoder[8]`
e$`extern "C" const uint32_t __overlay_image_decoder[8]`

export function setup(): void {
    State.zeroInputs()
}

export function exec(): void {
    DmaCopy.init()
    const copy = light_idle ? $cb(DmaCopy.copyIdle) : $cb(copyPolling)
    Overlay.exec(e$`__overlay_image_encoder`, $cb(EncoderStage.run), copy)
    Overlay.exec(e$`__overlay_image_decoder`, $cb(DecoderStage.run), copy)
}

function copyPolling(dst: u32, src: u32, size: u32): void {
    // Submit one request per 1,024-word chunk to match the polling capture's transfer pattern.
    const chunk_bytes = 1024 * 4
    while (size > chunk_bytes) {
        DmaCopy.copy(dst, src, chunk_bytes)
        dst += chunk_bytes
        src += chunk_bytes
        size -= chunk_bytes
    }
    if (size != 0) DmaCopy.copy(dst, src, size)
}

export function report(): void {
}

export function teardown(): void {
}
