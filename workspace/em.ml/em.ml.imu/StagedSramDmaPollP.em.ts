import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as StagedSramDmaA from '@em.ml.imu/StagedSramDmaA.em'
import * as StagedSramDmaC from '@em.ml.imu/StagedSramDmaC.em'

export namespace em$meta {
    export function em$configure() {
        $using(StagedSramDmaC)
        StagedSramDmaA.light_idle.$$val = false
    }
}
