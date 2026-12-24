import '@$$emscript'
export const $U = $declare('MODULE')

import * as Decoder from '@em.ml.imu/Decoder.em'
import * as State from '@em.ml.imu/OverlayState.em'

export namespace em$meta {
    export const em$overlay = 'decoder'
}

//>> ---- em$targ ---- <<//

export function run(): void {
    if (State.trace_stages) $['%%d+']
    State.setScore(Decoder.run(State.latentView(), State.inputView()))
    if (State.trace_stages) $['%%d-']
}
