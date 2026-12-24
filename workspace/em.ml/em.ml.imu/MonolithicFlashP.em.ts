import '@$$emscript'
export const $U = $declare('MODULE')

import * as RunnerP from '@em.mark/RunnerP.em'
import * as MonolithicFlashA from '@em.ml.imu/MonolithicFlashA.em'

export namespace em$meta {
    export function em$configure() {
        $using(RunnerP)
        RunnerP.Activity.$$dlg = MonolithicFlashA
        $property['em.build.BootFlash'] = false
    }
}

//>> ---- em$targ ---- <<//

// MathF32 also defines em$run, so select the measurement runner explicitly.
export function em$run(): void {
    RunnerP.em$run()
}
