import '@$$emscript'
export const $U = $declare('COMPOSITE')

import * as BoardController from '@em.utils/BoardController.em'
import * as BusyWait from '@em.utils/BusyWait.em'
import * as Common from '@em.mcu/Common.em'
import * as Console from '@em.lang/Console.em'
import * as ConsoleUart2 from '@ren.mcu.da1453x/ConsoleUart2.em'
import * as Debug from '@em.lang/Debug.em'
import * as GpioN from '@em.hal/GpioN.em'
import * as GpioT from '@ren.mcu.da1453x/GpioT.em'
import * as LedT from '@em.utils/LedT.em'
import * as Mcu from '@ren.mcu.da1453x/Mcu.em'

export const AppLed = $clone(LedT)
export const AppLedPin = $clone(GpioT)
export const AppOutPin = $clone(GpioT)
export const DbgA = $clone(GpioT)
export const DbgC = $clone(GpioT)
export const DbgD = $clone(GpioT)
export const SysLed = $clone(LedT)
export const SysLedPin = $clone(GpioT)

const BRD_DEFAULTS = {
    activeLowLeds: false,
    pins: {
        appLed: <i16>-1,
        appOut: <i16>-1,
        sysDbgA: <i16>-1,
        sysDbgC: <i16>-1,
        sysDbgD: <i16>-1,
        sysLed: <i16>-1,
    },
}

export function em$configure(): void {
    if ($isbare()) return
    const board = $board(BRD_DEFAULTS)
    const { appLed, appOut, sysDbgA, sysDbgC, sysDbgD, sysLed } = board.pins
    if ([appLed, appOut, sysDbgA, sysDbgC, sysDbgD, sysLed].some(pin => pin < 0 || pin > 11)) {
        throw new Error('BoardC requires AppLed, AppOut, DbgA, DbgC, DbgD, and SysLed pins in port 0')
    }

    $using(BoardController)
    $using(Console)
    AppLed.Pin.$$dlg = AppLedPin
    AppLed.active_low.$$val = board.activeLowLeds
    AppLedPin.pin_num.$$val = appLed
    AppOutPin.pin_num.$$val = appOut
    BoardController.Led.$$dlg = SysLed
    DbgA.pin_num.$$val = sysDbgA
    Debug.DbgA.$$dlg = DbgA
    Debug.DbgB.$$dlg = GpioN
    DbgC.pin_num.$$val = sysDbgC
    Debug.DbgC.$$dlg = DbgC
    DbgD.pin_num.$$val = sysDbgD
    Debug.DbgD.$$dlg = DbgD
    SysLed.Pin.$$dlg = SysLedPin
    SysLed.active_low.$$val = board.activeLowLeds
    SysLedPin.pin_num.$$val = sysLed

    BusyWait.scalar.$$val = 2
    Common.BusyWait.$$dlg = BusyWait
    Common.Mcu.$$dlg = Mcu
    Common.ConsoleUart.$$dlg = ConsoleUart2
    ConsoleUart2.TxPin.$$dlg = AppOutPin
}
