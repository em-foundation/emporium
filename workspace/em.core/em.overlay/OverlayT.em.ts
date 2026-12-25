import '@$$emscript'
export const $T = $declare('TEMPLATE')

import * as ImageLoader from '@em.overlay/ImageLoader.em'
import * as T from '@em.overlay/ImageLoaderTypes.em'
import * as OverlayI from '@em.overlay/OverlayI.em'

export namespace em$template {

    export const $U = $declare('MODULE', OverlayI)

    type Entry = cb_t<[]>

    const entry = $config<Entry>($cb(null))
    const offset = $config<u32>(0)

    export namespace em$meta {
        export function bind(func: Entry, ...buckets: string[]): void {
            const prefix = 'em.overlay.'
            const keys = Object.keys($property).filter(key => key.startsWith(prefix))
            const index = keys.length
            const name = $U.uid.replace(/[^a-zA-Z0-9_]/g, '_')
            const ordinal = index.toString().padStart(4, '0')
            entry.$$val = func
            offset.$$val = index * $sizeof<T.ImageDesc>()
            $property[`${prefix}${ordinal}_${name}`] = buckets.join(', ')
        }
    }

    //>> ---- em$targ ---- <<//

    e$`extern "C" uint8_t __overlay_images__`

    const image = $$(e$`*(em_overlay_ImageLoaderTypes::ImageDesc*)(&__overlay_images__ + offset)`)

    var handle: opaq_t = <opaq_t>e$`(void*)0`

    export function em$startup(): void {
        handle = ImageLoader.prepare(image)
    }

    export function dump(): void {
        printf`offset=%d handle=%08x\n`(<i32>offset, $cast2<u32>(handle))
    }

    export function exec(): void {
        ImageLoader.load(handle)
        entry()
    }
}

export function $clone() {
    return { $T, ...em$template }
}