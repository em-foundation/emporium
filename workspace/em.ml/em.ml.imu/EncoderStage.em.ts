import '@$$emscript'
export const $U = $declare('MODULE')

import * as Encoder from '@em.ml.imu/Encoder.em'
import * as State from '@em.ml.imu/OverlayState.em'

export namespace em$meta {
    export const em$overlay = 'encoder'
}

//>> ---- em$targ ---- <<//

export function run(): void {
    if (State.trace_stages) $['%%d+']
    Encoder.run(State.inputView(), State.latentView())
    if (State.trace_stages) $['%%d-']
}
