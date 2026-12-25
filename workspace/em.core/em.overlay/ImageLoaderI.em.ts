import '@$$emscript'
export const $U = $declare('INTERFACE')

import * as T from '@em.overlay/ImageLoaderTypes.em'

export interface em$meta { }

export interface $I {
    em$meta: em$meta
    load(handle: opaq_t): void
    prepare(image: $$<T.ImageDesc>): opaq_t
    startup(): void
}
