import '@$$emscript'
export const $U = $declare('MODULE')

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
    Encode.exec()
    Decode.exec()
}
