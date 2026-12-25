import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ImuStagedSramA from '@em.ml.imu.test/ImuStagedSramA.em'
import * as RunnerP from '@em.mark/RunnerP.em'

export namespace em$meta {
    export function em$configure() {
        $using(RunnerP)
        RunnerP.Activity.$$dlg = ImuStagedSramA
        RunnerP.run_from_sram.$$val = true
    }
}
