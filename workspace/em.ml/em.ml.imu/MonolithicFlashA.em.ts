import '@$$emscript'
export const $U = $declare('MODULE', ActivityI)

import * as ActivityI from '@em.mark/ActivityI.em'
import * as Reference from '@em.ml.imu/Reference.em'
import * as State from '@em.ml.imu/OverlayState.em'

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

export function setup(): void {
    State.zeroInputs()
}

export function exec(): void {
    State.setScore(Reference.predict(State.inputView()))
}

export function report(): void {
}

export function teardown(): void {
}
