import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as BoardController from '@em.utils/BoardController.em'
import * as Common from '@em.mcu/Common.em'
import * as Console from '@em.lang/Console.em'
import * as ConsoleUart2 from '@ren.distro.da1453x/ConsoleUart2.em'
import * as Mcu from '@ren.distro.da1453x/Mcu.em'
import * as SysLed from '@ren.distro.da1453x/SysLed.em'

const BRD_DEFAULTS = {
    activeLowLeds: false,
    pins: {
        appOut: <i16>-1,
        sysLed: <i16>-1,
    },
}

export function em$configure(): void {
    if ($isbare()) return
    const board = $board(BRD_DEFAULTS)
    const { appOut, sysLed } = board.pins
    if (appOut < 0 || appOut > 11 || sysLed < 0 || sysLed > 11) {
        throw new Error('BoardC requires AppOut and SysLed pins in port 0')
    }

    $using(BoardController)
    $using(Console)
    BoardController.Led.$$dlg = SysLed
    SysLed.pin_num.$$val = sysLed
    SysLed.active_low.$$val = board.activeLowLeds

    Common.Mcu.$$dlg = Mcu
    Common.ConsoleUart.$$dlg = ConsoleUart2
    ConsoleUart2.pin_num.$$val = appOut
}
