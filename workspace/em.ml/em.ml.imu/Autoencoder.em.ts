import '@$$emscript'
export const $U = $declare('MODULE')

import * as Encoder from '@em.ml.imu/Encoder.em'
import * as Decoder from '@em.ml.imu/Decoder.em'

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

class Latent extends $vector<i8> { $len = 16 }

export function predict(inputs: index_t<f32>): f32 {
    let latent = Latent.$make()
    Encoder.run(inputs, latent)
    return Decoder.run(latent, inputs)
}
