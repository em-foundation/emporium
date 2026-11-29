import '@$$emscript'
export const $U = $declare('COMPOSITE')

export function em$generate() {
    let out = $outfile('em.distro.sandbox.arm/REGS.hpp')
    out.addFile('../em.sandbox.arm/em.distro.sandbox.arm/REGS.hpp.txt')
    out.close()
}
