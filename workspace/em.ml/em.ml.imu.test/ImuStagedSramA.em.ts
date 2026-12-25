import '@$$emscript'
export const $U = $declare('MODULE', ActivityI)

import * as ActivityI from '@em.mark/ActivityI.em'
import * as DecodeEntry from '@em.ml.imu.decode/Entry.em'
import * as EncodeEntry from '@em.ml.imu.encode/Entry.em'
import * as OverlayT from '@em.overlay/OverlayT.em'
import * as State from '@em.ml.imu.common/State.em'

export const Decode = $clone(OverlayT)
export const Encode = $clone(OverlayT)

export namespace em$meta {
    export function em$configure() {
        Decode.em$meta.bind($cb('run', 'em_ml_imu_decode_Entry'), 'em.ml.imu.decode')
        Encode.em$meta.bind($cb('run', 'em_ml_imu_encode_Entry'), 'em.ml.imu.encode')
    }
}

//>> ---- em$targ ---- <<//

export function exec(): void {
    Encode.exec()
    Decode.exec()
}

export function report(): void { }

export function setup(): void {
    State.zeroInputs()
}

export function teardown(): void { }
