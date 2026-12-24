import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as RunnerP from '@em.mark/RunnerP.em'
import * as State from '@em.ml.imu/OverlayState.em'
import * as StagedSramDmaA from '@em.ml.imu/StagedSramDmaA.em'
import * as Overlay from '@overlay.demo/Overlay.em'

export namespace em$meta {
    export function em$configure() {
        $using(RunnerP)
        RunnerP.Activity.$$dlg = StagedSramDmaA
        RunnerP.run_from_sram.$$val = true
        State.trace_stages.$$val = false
        Overlay.trace_copies.$$val = false
    }
}
