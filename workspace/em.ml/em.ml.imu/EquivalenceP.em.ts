import '@$$emscript'
export const $U = $declare('MODULE')

import * as Autoencoder from '@em.ml.imu/Autoencoder.em'
import * as Reference from '@em.ml.imu/Reference.em'
import * as MathF32 from '@em.utils/MathF32.em'

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

const INPUTS = 90

class Inputs extends $vector<f32> { $len = INPUTS }

export function em$run() {
    let inputs = Inputs.$make()
    let failures: i32 = 0
    for (const k of $range(4)) {
        for (const i of $range(INPUTS)) {
            if (k == 0) inputs[i] = 0.0
            else if (k == 1) inputs[i] = 1.0
            else if (k == 2) inputs[i] = (i % 2 == 0) ? -1.0 : 1.0
            else inputs[i] = $cast2<f32>($cast2<i32>(i % 17) - 8) * 0.25
        }
        const expected = Reference.predict(inputs)
        const actual = Autoencoder.predict(inputs)
        const pass = expected == actual
        printf`case %d: %s\n`(k, pass ? t$`PASS` : t$`FAIL`)
        MathF32.println(expected)
        MathF32.println(actual)
        if (!pass) failures += 1
    }
    printf`failures: %d\n`(failures)
}
