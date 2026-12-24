import '@$$emscript'
export const $U = $declare('MODULE')

export namespace em$meta {
}

//>> ---- em$targ ---- <<//

var value: i32 = 0

export function read(): i32 {
    return value
}

export function write(next: i32): void {
    value = next
}
