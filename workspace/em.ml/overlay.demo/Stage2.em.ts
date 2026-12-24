import '@$$emscript'
export const $U = $declare('MODULE')

import * as Shared from '@overlay.demo/Shared.em'

export namespace em$meta {
    export const em$overlay = 'stage2'
}

//>> ---- em$targ ---- <<//

export function run(): void {
    Shared.write(Shared.read() + 1)
}
