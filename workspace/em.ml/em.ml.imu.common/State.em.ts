
import '@$$emscript'
export const $U = $declare('MODULE')

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export const INPUTS = 90
export const LATENTS = 16

class Inputs extends $vector<f32> { $len = INPUTS }
class Latent extends $vector<i8> { $len = LATENTS }

var inputs: Inputs
var latent: Latent
var score: volatile_t<f32>

export function getScore(): f32 {
    return score
}

export function inputView(): index_t<f32> {
    return inputs
}

export function latentView(): index_t<i8> {
    return latent
}

export function setScore(value: f32): void {
    score = value
}

export function zeroInputs(): void {
    for (const i of $range(INPUTS)) inputs[i] = 0.0
}
