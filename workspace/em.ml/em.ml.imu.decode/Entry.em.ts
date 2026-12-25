
import '@$$emscript'
export const $U = $declare('MODULE')

import * as Decoder from '@em.ml.imu.decode/Decoder.em'
import * as State from '@em.ml.imu.common/State.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function run(): void {
    State.setScore(Decoder.run(State.latentView(), State.inputView()))
}
