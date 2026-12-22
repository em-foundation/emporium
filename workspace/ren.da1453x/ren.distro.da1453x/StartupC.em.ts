import '@$$emscript'
export const $U = $declare('COMPOSITE')

export function em$generate() {
    const out = $outfile('ren.distro.da1453x/startup.cpp')
    out.addFrag(`
        |-> #include "../em.arch.arm/intr.cpp"
        |-> #include "../em.arch.arm/startup.cpp"

        |-> extern "C" bool __is_warm() {
        |->     return false;
        |-> }
    `)
    out.close()
}
