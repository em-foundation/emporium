import '@$$emscript'
export const $U = $declare('MODULE', McuI)

import * as $R from '@silabs.distro.efr32x/REGS.em'

import * as Debug from '@em.lang/Debug.em'
import * as McuI from '@em.hal/McuI.em'

const use_sram = $config<bool_t>()

export namespace em$meta {
    export function em$construct() {
        use_sram.$$val = $property('em.build.BootFlash', false)
    }
}

//>> ---- em$targ ---- <<//

export function isWarm(): bool_t {
    return false
}

// Match the Simplicity SDK Series 2 Config 2 buck regulator defaults.
function initDcdc(): void {
    $R.CMU.CLKEN0_SET.$$ = $R.CMU_CLKEN0_DCDC
    e$`DCDC->EN_SET = DCDC_EN_EN`
    let was_locked = (e$`DCDC->LOCKSTATUS` & e$`DCDC_LOCKSTATUS_LOCK`) != 0
    e$`DCDC->LOCK = DCDC_LOCK_LOCKKEY_UNLOCKKEY`
    // VREGIN comparator threshold encoding 3 selects 2.3 V.
    e$`EMU->VREGVDDCMPCTRL = (3UL << _EMU_VREGVDDCMPCTRL_THRESSEL_SHIFT) | EMU_VREGVDDCMPCTRL_VREGINCMPEN`
    e$`DCDC->CTRL = (DCDC->CTRL & ~(_DCDC_CTRL_IPKTMAXCTRL_MASK | _DCDC_CTRL_DCMONLYEN_MASK)) | DCDC_CTRL_IPKTMAXCTRL_TMAX_1P19us | DCDC_CTRL_DCMONLYEN`
    e$`DCDC->EM01CTRL0 = DCDC_EM01CTRL0_DRVSPEED_DEFAULT_SETTING | DCDC_EM01CTRL0_IPKVAL_Load60mA`
    e$`DCDC->EM23CTRL0 = DCDC_EM23CTRL0_DRVSPEED_DEFAULT_SETTING | DCDC_EM23CTRL0_IPKVAL_LOAD5MA`
    for (let i = 0; i < 1000000; ++i) {
        if ((e$`DCDC->STATUS` & e$`DCDC_STATUS_VREGIN`) != 0) continue
        e$`DCDC->IF_CLR = DCDC_IF_REGULATION`
        e$`DCDC->CTRL_SET = DCDC_CTRL_MODE`
        for (let j = 0; j < 1000000; ++j) {
            if ((e$`DCDC->IF` & e$`DCDC_IF_REGULATION`) != 0) break
        }
        break
    }
    if (was_locked) {
        e$`DCDC->LOCK = DCDC_LOCK_LOCKKEY_DEFAULT`
    }
}

export function startup(): void {
    if (use_sram) {
        let cache_clock = e$`CMU->CLKEN1 & CMU_CLKEN1_ICACHE0`
        e$`CMU->CLKEN1_SET = CMU_CLKEN1_ICACHE0`
        e$`ICACHE0->CTRL_SET = ICACHE_CTRL_CACHEDIS`
        if (cache_clock == 0) e$`CMU->CLKEN1_CLR = CMU_CLKEN1_ICACHE0`
        e$`asm volatile ("dsb sy" ::: "memory")`
        e$`asm volatile ("isb sy" ::: "memory")`
    }
    initDcdc()
    //
    $R.CMU.CLKEN0_SET.$$ = $R.CMU_CLKEN0_HFXO0
    $R.HFXO0.XTALCFG.$$ = 0x0b200820
    $R.HFXO0.XTALCTRL.$$ = 0x83797907
    $R.HFXO0.CTRL_SET.$$ = $R.HFXO_CTRL_FORCEEN
    while (($R.HFXO0.STATUS.$$ & $R.HFXO_STATUS_RDY) == 0) { }
    $R.CMU.SYSCLKCTRL_SET.$$ = ($R.CMU_SYSCLKCTRL_CLKSEL_HFXO | $R.CMU_SYSCLKCTRL_PCLKPRESC_DIV2)
    //
    $R.CMU.CLKEN0_SET.$$ = $R.CMU_CLKEN0_DPLL0
    $R.CMU.DPLLREFCLKCTRL.$$ = $R.CMU_DPLLREFCLKCTRL_CLKSEL_HFXO
    $R.DPLL0.EN.$$ = 0
    $R.DPLL0.CFG.$$ = 0x5 // TODO
    $R.DPLL0.CFG1.$$ = 0x0eff077f // TODO
    $R.DPLL0.EN.$$ = 1
    $R.CMU.SYSCLKCTRL_CLR.$$ = $R._CMU_SYSCLKCTRL_CLKSEL_MASK
    $R.CMU.SYSCLKCTRL_SET.$$ = $R.CMU_SYSCLKCTRL_CLKSEL_HFRCODPLL
    //
    $R.CMU.CLKEN0_SET.$$ = $R.CMU_CLKEN0_FSRCO
    $R.CMU.EM01GRPACLKCTRL_SET.$$ = $R.CMU_EM01GRPACLKCTRL_CLKSEL_FSRCO
    //
    $R.CMU.CLKEN0_SET.$$ = $R.CMU_CLKEN0_GPIO
    Debug.startup()
    $['%%a:'](3)
}
