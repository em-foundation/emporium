import '@$$emscript'
export const $U = $declare('MODULE')

import * as DecodeEntry from '@em.ml.imu.decode/Entry.em'
import * as EncodeEntry from '@em.ml.imu.encode/Entry.em'
import * as MathF32 from '@em.utils/MathF32.em'
import * as OverlayT from '@em.overlay/OverlayT.em'
import * as State from '@em.ml.imu.common/State.em'

export const Decode = $clone(OverlayT)
export const Encode = $clone(OverlayT)

export namespace em$meta {
    export function em$configure() {
        Decode.em$meta.bind($cb('run', 'em_ml_imu_decode_Entry'), 'em.ml.imu.decode')
        Encode.em$meta.bind($cb('run', 'em_ml_imu_encode_Entry'), 'em.ml.imu.encode')
    }
}

//>> ---- em$targ ---- <<//

export function em$run(): void {
    let inputs = State.inputView()
    let failures: i32 = 0
    for (const k of $range(4)) {
        for (const i of $range(State.INPUTS)) {
            if (k == 0) inputs[i] = 0.0
            else if (k == 1) inputs[i] = 1.0
            else if (k == 2) inputs[i] = (i % 2 == 0) ? -1.0 : 1.0
            else inputs[i] = $cast2<f32>($cast2<i32>(i % 17) - 8) * 0.25
        }
        let expected: f32 = 0.229848
        if (k == 0) expected = 0.007018
        else if (k == 3) expected = 0.287746
        Encode.exec()
        Decode.exec()
        const actual = State.getScore()
        const diff = actual - expected
        const pass = diff >= -0.000001 && diff <= 0.000001
        printf`case %d: %s\n`(<i32>k, pass ? t$`PASS` : t$`FAIL`)
        MathF32.println(expected)
        MathF32.println(actual)
        if (!pass) failures += 1
    }
    printf`failures: %d\n`(failures)
}