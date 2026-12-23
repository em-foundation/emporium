import '@$$emscript'
export const $U = $declare('MODULE')

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function em$run() {
    e$`SetWord16(SET_FREEZE_REG, FRZ_WDOG)`
    // D5 on the DA1453x Pro motherboard is active high on P0_9.
    const led_mask = 1 << 9
    const output_mode = 0x0300
    e$`SetWord16(P0_SET_DATA_REG, led_mask)`
    e$`SetWord16(P09_MODE_REG, output_mode | FUNC_GPIO)`
    e$`SetWord16(PAD_LATCH_REG, GetWord16(PAD_LATCH_REG) | PAD_LATCH_EN)`
}
