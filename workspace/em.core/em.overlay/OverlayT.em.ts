import '@$$emscript'
export const $T = $declare('TEMPLATE')

import * as T from '@em.overlay/ImageLoaderTypes.em'
import * as OverlayI from '@em.overlay/OverlayI.em'

export namespace em$template {

    export const $U = $declare('MODULE', OverlayI)

    const offset = $config<u32>(0)

    export namespace em$meta {
        export function bind(...buckets: string[]): void {
            const prefix = 'em.overlay.'
            const keys = Object.keys($property).filter(key => key.startsWith(prefix))
            const index = keys.length
            const name = $U.uid.replace(/[^a-zA-Z0-9_]/g, '_')
            const ordinal = index.toString().padStart(4, '0')
            offset.$$val = index * $sizeof<T.ImageDesc>()
            $property[`${prefix}${ordinal}_${name}`] = buckets.join(', ')
        }
    }

    //>> ---- em$targ ---- <<//

    export function exec(): void {
    }
}

export function $clone() {
    return { $T, ...em$template }
}
