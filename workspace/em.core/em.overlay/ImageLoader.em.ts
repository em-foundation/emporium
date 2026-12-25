import '@$$emscript'
export const $U = $declare('MODULE', ImageLoaderI)

import * as ImageLoaderI from '@em.overlay/ImageLoaderI.em'
import * as T from '@em.overlay/ImageLoaderTypes.em'

export const Impl = $proxy<ImageLoaderI.$I>()

export namespace em$meta { }

//>> ---- em$targ ---- <<//

export function em$startup(): void {
    Impl.startup()
}
export function load(handle: opaq_t): void {
    Impl.load(handle)
}

export function prepare(image: $$<T.ImageDesc>): opaq_t {
    return Impl.prepare(image)
}
