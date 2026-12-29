import '@$$emscript'
export const $U = $declare('MODULE')

import * as BoardC from '@$distro/BoardC.em'
import * as Common from '@em.mcu/Common.em'

export namespace em$meta {
    export function em$construct() {
        $using(BoardC)
    }
}

//>> ---- em$targ ---- <<//

export function em$run(): void {
    printf`Entering deep sleep\n`()
    Common.Idle.setLevel(0)
    Common.GlobalInterrupts.enable()
    Common.Idle.exec()
    printf`Unexpected wake\n`()
    fail()
}
