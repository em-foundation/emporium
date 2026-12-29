import '@$$emscript'
export const $U = $declare('MODULE')

import * as Common from '@em.mcu/Common.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as $R from '@ren.distro.da1453x/REGS.em'
import * as RcxClock from '@ren.mcu.da1453x/RcxClock.em'

//>> ---- em$targ ---- <<//

export function em$run(): void {
    printf`Entering deep sleep\n`()
    Common.Idle.setLevel(0)
    IntrVec.PRIMASK_set(0)
    $R.SYS.PMU_CTRL.$h &= ~$R.TIM_SLEEP
    while (!($R.SYS.SYS_STAT.$h & $R.TIM_IS_UP)) { }
    RcxClock.enable()
    Common.Idle.exec()
    printf`Unexpected wake\n`()
    fail()
}
