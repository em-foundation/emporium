import '@$$emscript'
export const $U = $declare('MODULE')

import * as Shared from '@overlay.demo/Shared.em'

const values = $table<i32>([9, 2, 11, 6])

export namespace em$meta {
    export const em$overlay = 'stage1'
}

//>> ---- em$targ ---- <<//

var initialized: volatile_t<i32> = 5
var zeroed: volatile_t<i32>

export function run(): void {
    printf`Stage1: data=%d bss=%d\n`(initialized, zeroed)
    initialized = 99
    zeroed = 88
    Shared.write(values[Shared.read() & 3])
}
