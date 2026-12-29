import '@$$emscript'
export const $U = $declare('MODULE', OneShotI)

import * as $R from '@ren.distro.da1453x/REGS.em'

import * as GlobalInterrupts from '@em.arch.arm/GlobalInterrupts.em'
import * as Idle from '@ren.mcu.da1453x/Idle.em'
import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as RcxClock from '@ren.mcu.da1453x/RcxClock.em'
import * as OneShotI from '@em.hal/OneShotI.em'

export namespace em$meta {
    export function em$construct(): void {
        IntrVec.em$meta.useIntr('SWTIM')
    }
}

//>> ---- em$targ ---- <<//

const IRQn = e$`SWTIM_IRQn`
const MAX_USECS = 2_048_000 // 65,536 ticks at nominal 32 kHz.

var cur_arg: arg_t
var cur_fxn: OneShotI.Handler = $null

export function disable(): void {
    IntrVec.NVIC_disable(IRQn)
    $R.TIMER0.TIMER0_CTRL.$h &= ~$R.TIM0_CTRL
    IntrVec.NVIC_clear(IRQn)
    cur_fxn = $null
    Idle.setLevel(0)
}

export function enable(msecs: u32, handler: OneShotI.Handler, arg: arg_t): void {
    if (msecs > MAX_USECS / 1000) fail()
    uenable(msecs * 1000, handler, arg)
}

export function uenable(usecs: u32, handler: OneShotI.Handler, arg: arg_t): void {
    if (usecs > MAX_USECS) fail()
    const hz = RcxClock.isSelected() ? RcxClock.getHz() : 32_000
    // Split the product to round up to a whole tick with 32-bit arithmetic.
    const scaled = (usecs / 1000) * hz + ((usecs % 1000) * hz + 999) / 1000
    const ticks = (scaled + 999) / 1000
    const key = GlobalInterrupts.disable()
    disable()
    cur_fxn = handler
    cur_arg = arg
    Idle.setLevel(1)
    $R.CLK.CLK_PER.$h = ($R.CLK.CLK_PER.$h & ~$R.TMR_DIV) | $R.TMR_ENABLE
    // Select LP clock with the ON-counter divider bypassed.
    $R.TIMER0.TIMER0_CTRL.$h = $R.TIM0_CLK_DIV
    $R.TIMER0.TIMER0_RELOAD_M.$h = 0
    $R.TIMER0.TIMER0_RELOAD_N.$h = 0
    $R.TIMER0.TIMER0_ON.$h = ticks > 1 ? ticks - 1 : 1
    $R.TIMER0.TIMER0_CTRL.$h |= $R.TIM0_CTRL
    // Wait for Timer0 to assert its startup IRQ before clearing it and enabling delivery.
    while (!(e$`NVIC_GetPendingIRQ(SWTIM_IRQn)`)) { }
    IntrVec.NVIC_clear(IRQn)
    IntrVec.NVIC_enable(IRQn)
    GlobalInterrupts.restore(key)
}

export function SWTIM_isr$$(): void {
    const handler = cur_fxn
    const arg = cur_arg
    disable()
    if (handler != $null) handler(arg)
}
