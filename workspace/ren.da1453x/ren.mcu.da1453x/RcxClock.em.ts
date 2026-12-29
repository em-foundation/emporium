import '@$$emscript'
export const $U = $declare('MODULE')

import * as $R from '@ren.distro.da1453x/REGS.em'
import * as BusyWait from '@em.utils/BusyWait.em'

const LP_CLK_RCX = 1 << 3
const CALIB_CYCLES = 30
const REF_HZ = 16_000_000

var rcx_hz: u32

export function enable(): void {
    if (rcx_hz == 0) {
        // Use the SDK's clamp trim and core retention supply for RCX.
        $R.SYS.POWER_AON_CTRL.$h = ($R.SYS.POWER_AON_CTRL.$h & ~$R.LDO_RET_TRIM) | (0xe << 10)
        $R.SYS.POWER_CTRL.$h |= $R.LDO_CORE_RET_ENABLE
        $R.SYS.GP_DATA.$h = ($R.SYS.GP_DATA.$h & ~$R.FORCE_RCX_VDD) | $R.FORCE_RCX_VREF
        $R.CLK.CLK_RCX.$h = ($R.CLK.CLK_RCX.$h & ~$R.RCX_BIAS) | (0xb << 8) | $R.RCX_ENABLE
        BusyWait.wait(1_000)
        $R.CLK.CLK_REF_CNT.$h = CALIB_CYCLES
        $R.CLK.CLK_REF_SEL.$h = $R.REF_CLK_SEL | $R.REF_CAL_START
        while ($R.CLK.CLK_REF_SEL.$h & $R.REF_CAL_START) { }
        const ref_cycles = (<u32>$R.CLK.CLK_REF_VAL_H.$h << 16) | $R.CLK.CLK_REF_VAL_L.$h
        if (ref_cycles == 0) fail()
        rcx_hz = (REF_HZ * CALIB_CYCLES + ref_cycles / 2) / ref_cycles
    }
    $R.CLK.CLK_CTRL.$h = ($R.CLK.CLK_CTRL.$h & ~$R.LP_CLK_SEL) | LP_CLK_RCX
}

export function getHz(): u32 {
    return rcx_hz
}

export function isSelected(): bool_t {
    return ($R.CLK.CLK_CTRL.$h & $R.LP_CLK_SEL) == LP_CLK_RCX
}
