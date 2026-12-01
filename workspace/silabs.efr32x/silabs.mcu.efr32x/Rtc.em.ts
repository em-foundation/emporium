import '@$$emscript'
export const $U = $declare('MODULE')

import * as $R from '@silabs.distro.efr32x/REGS.em'

import * as IntrVec from '@em.arch.arm/IntrVec.em'
import * as RtcI from '@em.hal/RtcI.em'
import * as T from '@em.utils/TimeTypes.em'

export type Handler = RtcI.Handler

export namespace em$meta {
    export function em$construct() {
        IntrVec.em$meta.useIntr('RTCC')
    }
}

//>> ---- em$targ ---- <<//

var cur_hlr = <Handler>$null

export function em$startup() {
    $R.CMU.CLKEN0_SET.$$ = $R.CMU_CLKEN0_RTCC
    $R.CMU.CLKEN0_SET.$$ = $R.CMU_CLKEN0_LFXO
    // Match the Explorer Kit's 32.768 kHz crystal tuning.
    e$`LFXO->CAL = (LFXO->CAL & ~_LFXO_CAL_CAPTUNE_MASK) | (0x19UL << _LFXO_CAL_CAPTUNE_SHIFT)`
    e$`LFXO->CTRL_CLR = LFXO_CTRL_DISONDEMAND`
    $R.CMU.RTCCCLKCTRL.$$ = $R.CMU_RTCCCLKCTRL_CLKSEL_LFXO
    $R.CMU.EM23GRPACLKCTRL.$$ = $R.CMU_EM23GRPACLKCTRL_CLKSEL_LFXO
    while ((e$`LFXO->STATUS` & e$`LFXO_STATUS_RDY`) == 0) { }
    $R.RTCC.EN.$$ = 0
    $R.RTCC.CFG_SET.$$ = $R.RTCC_CFG_CNTPRESC_DIV8192
    $R.RTCC.EN.$$ = 1
    $R.RTCC.CC[0].CTRL.$$ = $R.RTCC_CC_CTRL_MODE_OUTPUTCOMPARE
    $R.RTCC.CMD_SET.$$ = $R.RTCC_CMD_START
    $['%%c']
}

export function disable() {
    $R.RTCC.IEN_CLR.$$ = $R.RTCC_IEN_CC0
    $R.RTCC.IF_CLR.$$ = $R.RTCC_IF_CC0
    IntrVec.NVIC_disable(e$`RTCC_IRQn`)
    IntrVec.NVIC_clear(e$`RTCC_IRQn`)
    cur_hlr = $null
}

export function enable(thresh: T.RtcThresh, handler: Handler) {
    disable()
    cur_hlr = handler
    $R.RTCC.CC[0].OCVALUE.$$ = thresh
    $R.RTCC.IEN_SET.$$ = $R.RTCC_IEN_CC0
    if ($cast2<i32>(thresh - $R.RTCC.CNT.$$) <= 0) {
        $R.RTCC.IF_SET.$$ = $R.RTCC_IF_CC0
    }
    IntrVec.NVIC_enable(e$`RTCC_IRQn`)
}

export function getRawTime(): T.RawTime {
    let res = T.RawTime.$make()
    let count = $R.RTCC.CNT.$$
    let precount = $R.RTCC.PRECNT.$$
    while (count != $R.RTCC.CNT.$$) {
        count = $R.RTCC.CNT.$$
        precount = $R.RTCC.PRECNT.$$
    }
    res.secs = count >> 2
    res.subs = ((count & 3) << 30) | ((precount & 0x1fff) << 17)
    return res
}

export function toThresh(secs: T.Secs30p2): T.RtcThresh {
    // LFXO divided by 8192 gives four counter ticks per second.
    return secs
}

export function RTCC_isr$$() {
    const handler = cur_hlr
    disable()
    if (handler) handler()
}
