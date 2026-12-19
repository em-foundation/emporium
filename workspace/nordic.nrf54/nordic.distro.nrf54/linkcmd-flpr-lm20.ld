ENTRY(em__start)

MEMORY
{
    LOAD : ORIGIN = 0x001E5000, LENGTH = 0x00018000
    PMEM : ORIGIN = 0x20067C00, LENGTH = 0x00018000
}

SECTIONS
{
    __boot_flag__ = 0;

    /*
     * Loader descriptor.
     * Six 32-bit words:
     *   code runtime address
     *   code load size in words
     *   data runtime address
     *   data load size in words
     *   bss runtime address
     *   bss size in words
     */
    .desc ORIGIN(LOAD) :
    {
        LONG(__code_addr__);
        LONG(__code_word_size__);
        LONG(__data_addr__);
        LONG(__data_word_size__);
        LONG(__bss_addr__);
        LONG(__bss_word_size__);
    } > LOAD

    /*
     * FLPR executable image.
     * INITPC should be __code_addr__ / em__start = 0x20067C00.
     */
    .text : AT(ORIGIN(LOAD) + SIZEOF(.desc))
    {
        __code_addr__ = .;
        KEEP(*(.start))
        *(.text .text.*)
        . = ALIGN(4);
     } > PMEM

    .const : AT(LOADADDR(.text) + ADDR(.const) - ADDR(.text))
    {
        *(.rodata .rodata.*)
        *(.constdata .constdata.*)
        . = ALIGN(4);
        __init_array_start = .;
        KEEP(*(SORT_BY_INIT_PRIORITY(.init_array.*)))
        KEEP(*(.init_array))
        __init_array_end = .;
    } > PMEM

    .intvec : AT(LOADADDR(.text) + ADDR(.intvec) - ADDR(.text))
    {
        KEEP(*(.intvec))
        __text_end__ = .;
    } > PMEM

    __data_load__ = ALIGN(LOADADDR(.intvec) + SIZEOF(.intvec), 4);

    .data : AT(__data_load__)
    {
        __data_addr__ = .;

        *(.sdata .sdata.*)
        *(.data .data.*)

        . = ALIGN(4);
        __data_end__ = .;
    } > PMEM

    /*
     * Runtime-only BSS.
     */
    .bss (NOLOAD) :
    {
        __bss_addr__ = .;

        *(.sbss .sbss.*)
        *(.bss .bss.*)
        *(COMMON)

        . = ALIGN(4);
        __bss_end__ = .;
    } > PMEM

    /*
     * Runtime symbols expected by startup.
     * Sizes are word counts.
     */
    __data_size__ = SIZEOF(.data) / 4;
    __bss_size__  = SIZEOF(.bss) / 4;

    __code_word_size__ = (__text_end__ - __code_addr__) / 4;
    __data_word_size__ = SIZEOF(.data) / 4;

    __code_size__ = __code_word_size__;

    /*
     * Load image copied by M33:
     *   .text/.rodata plus initialized .data load bytes.
     */
    __load_start__     = LOADADDR(.text);
    __load_end__       = __data_load__ + SIZEOF(.data);
    __load_word_size__ = (__load_end__ - __load_start__) / 4;

    __bss_word_size__ = __bss_size__;

    /*
     * Compatibility aliases.
     */
    __code_load__ = LOADADDR(.text);
    __heap_addr__ = __bss_end__;

    /*
     * RISC-V gp/sp.
     */
    __global_pointer__ = __data_addr__ + 0x800;
    __global_pointer$  = __global_pointer__;
    __stack_top__      = ORIGIN(PMEM) + LENGTH(PMEM);

    /*
     * Sanity checks.
     */
    ASSERT((__code_word_size__ * 4) == (__text_end__ - __code_addr__),
           "FLPR code image is not 4-byte aligned")

    ASSERT((__data_word_size__ * 4) == SIZEOF(.data),
           "FLPR data image is not 4-byte aligned")

    ASSERT((__load_word_size__ * 4) == (__load_end__ - __load_start__),
           "FLPR combined load image is not 4-byte aligned")

    ASSERT((__bss_word_size__ * 4) == SIZEOF(.bss),
           "FLPR bss is not 4-byte aligned")

    ASSERT(__bss_end__ <= __stack_top__ - 0x800, "FLPR image leaves less than 2 KiB for stack")
    ASSERT(__load_end__ <= ORIGIN(LOAD) + LENGTH(LOAD), "FLPR package overflows")
    ASSERT(em__start == ORIGIN(PMEM), "FLPR entry must start at PMEM")

    ASSERT(SIZEOF(.desc) == 24,
           "FLPR descriptor must be exactly 24 bytes")
}
