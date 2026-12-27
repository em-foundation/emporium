import '@$$emscript'
export const $U = $declare('MODULE')

import * as Common from '@em.mcu/Common.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'

//>> ---- em$targ ---- <<//

export function em$run(): void {
    printf`Entering deep sleep\n`()
    Common.Idle.setLevel(0)
    IntrVec.PRIMASK_set(0)
    Common.Idle.exec()
    printf`Unexpected wake\n`()
    fail()
}
