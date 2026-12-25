import '@$$emscript'
export const $U = $declare('MODULE', ActivityI)

import * as ActivityI from '@em.mark/ActivityI.em'
import * as DecodeEntry from '@em.ml.imu.decode/Entry.em'
import * as EncodeEntry from '@em.ml.imu.encode/Entry.em'
import * as State from '@em.ml.imu.common/State.em'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function exec(): void {
    EncodeEntry.run()
    DecodeEntry.run()
}

export function report(): void { }

export function setup(): void {
    State.zeroInputs()
}

export function teardown(): void { }
