import '@$$emscript'
export const $T = $declare('TEMPLATE')

import * as OverlayI from '@em.overlay/OverlayI.em'

export namespace em$template {

    export const $U = $declare('MODULE', OverlayI)

    export namespace em$meta {
        export function bind(...buckets: string[]): void {
            const name = $U.uid.replace(/[^a-zA-Z0-9_]/g, '_')
            $property[`em.overlay.${name}`] = buckets.join(', ')
        }
    }

    //>> ---- em$targ ---- <<//

    export function exec(): void {
    }
}

export function $clone() {
    return { $T, ...em$template }
}

