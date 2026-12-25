import '@$$emscript'
export const $U = $declare('MODULE')

import * as Encoder from '@em.ml.imu.encode/Encoder.em'
import * as State from '@em.ml.imu.common/State.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function run(): void {
    Encoder.run(State.inputView(), State.latentView())
}
