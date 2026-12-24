import '@$$emscript'
export const $U = $declare('MODULE')

export const trace_stages = $config<bool_t>(true)

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

export const INPUTS = 90

class Inputs extends $vector<f32> { $len = INPUTS }
class Latent extends $vector<i8> { $len = 16 }

var inputs: Inputs
var latent: Latent
var score: volatile_t<f32>

export function zeroInputs(): void {
    for (const i of $range(INPUTS)) inputs[i] = 0.0
}

export function inputView(): index_t<f32> {
    return inputs
}

export function latentView(): index_t<i8> {
    return latent
}

export function getScore(): f32 {
    return score
}

export function setScore(value: f32): void {
    score = value
}
