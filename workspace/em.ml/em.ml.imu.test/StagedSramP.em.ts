import '@$$emscript'
export const $U = $declare('MODULE')

import * as DecodeEntry from '@em.ml.imu.decode/Entry.em'
import * as EncodeEntry from '@em.ml.imu.encode/Entry.em'
import * as OverlayT from '@em.overlay/OverlayT.em'

export const Decode = $clone(OverlayT)
export const Encode = $clone(OverlayT)

export namespace em$meta {
    export function em$configure() {
        Decode.em$meta.bind('em.ml.imu.decode')
        Encode.em$meta.bind('em.ml.imu.encode')
    }
}

//>> ---- em$targ ---- <<//

export function em$run(): void {
    EncodeEntry.run()
    DecodeEntry.run()
}
