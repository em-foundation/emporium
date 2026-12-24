import '@$$emscript'
export const $U = $declare('MODULE')

import * as Autoencoder from '@em.ml.imu/Autoencoder.em'
import * as MathF32 from '@em.utils/MathF32.em'

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

const INPUTS = 90

class Inputs extends $vector<f32> { $len = INPUTS }

var res: volatile_t<f32> = 0.0

export function em$run() {
    let inputs = Inputs.$make()
    for (const i of $range(INPUTS)) inputs[i] = 0.0

    $['%%d+']
    res = Autoencoder.predict(inputs)
    $['%%d-']

    MathF32.println(res)
}
