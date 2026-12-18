import '@$$emscript'
export const $U = $declare('MODULE', SchemaI)

import * as SchemaI from '@em.link/SchemaI.em'
import * as TL from '@em.link/Types.em'

export const $S_name = 'BlueJoule-OTA'
export const $S_uuid = '0000b200-0000-1000-8000-00805f9b34fb'

export type Start_T = void
export const Start_uuid = '0000b201-0000-1000-8000-00805f9b34fb'

export type Data_T = frame_t<u8>
export const Data_uuid = '0000b202-0000-1000-8000-00805f9b34fb'
export const Data_writeWithoutResponse = true

export type Status_T = vec_t<u8, 8>
export const Status_uuid = '0000b203-0000-1000-8000-00805f9b34fb'

export namespace em$meta { }

//>> ---- em$targ ---- <<//

const FIRST_DATA_LEN = 244

export function Data_writeCommand(data: Data_T) {
    if (data.$len != FIRST_DATA_LEN) {
        printf`BlueJoule-OTA Data FAIL len=%d expected=%d\n`(data.$len, FIRST_DATA_LEN)
        halt()
        return
    }
    // Match the deterministic payload generator in the revised Zephyr Central.
    let prng: u32 = 0x6d2b79f5
    for (const i of $range(FIRST_DATA_LEN)) {
        prng ^= prng << 13
        prng ^= prng >> 17
        prng ^= prng << 5
        const expected = <u8>prng
        if (data[i] != expected) {
            printf`BlueJoule-OTA Data FAIL len=%d offset=%d expected=%02x got=%02x\n`(data.$len, i, expected, data[i])
            halt()
            return
        }
    }
    printf`BlueJoule-OTA Data PASS len=%d matches Zephyr\n`(data.$len)
    halt()
}

export function Status_read(obuf: TL.BufPtr): u8 {
    const len = $sizeof<Status_T>()
    for (const i of $range(len)) {
        obuf[i] = 0
    }
    return len
}

export function Start_write(_ibuf: TL.BufPtr) {
    // Discovery milestone stub.
}
