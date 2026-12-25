import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as ImuFlashA from '@em.ml.imu.test/ImuFlashA.em'
import * as RunnerP from '@em.mark/RunnerP.em'

export namespace em$meta {
    export function em$configure() {
        $using(RunnerP)
        RunnerP.Activity.$$dlg = ImuFlashA
    }
}
