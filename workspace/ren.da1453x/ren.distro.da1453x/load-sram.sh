
image=.out/main.out.bin
if [ ! -s "$image" ] || [ "$(wc -c < "$image")" -gt 16384 ]; then
    echo 'Expected a nonempty DA14531 image that fits in SysRAM1 (16 KiB).' >&2
    exit 1
fi

run_jlink() {
    "$JLINK" -Device DA14531 -If SWD -Speed 1000 -NoGui 1 -ExitOnError 1 "$@"
}

cat > .out/da14531-read-control.jlink <<'EOF'
exec DisableAutoUpdateFW
exec InhibitConnectRetries = 1
connect
halt
mem16 0x50000012 1
exit
EOF

if ! probe_log=$(run_jlink -CommandFile .out/da14531-read-control.jlink 2>&1); then
    printf '%s\n' "$probe_log" >&2
    exit 1
fi
ctrl=$(printf '%s\n' "$probe_log" | sed -n 's/^50000012 = \([[:xdigit:]]\{4\}\)[[:space:]]*$/\1/p')
serial=$(printf '%s\n' "$probe_log" | sed -n 's/^S\/N: \([0-9][0-9]*\)[[:space:]]*$/\1/p')
if [ -z "$ctrl" ] || [ -z "$serial" ]; then
    printf '%s\n' "$probe_log" >&2
    echo 'Could not read the DA14531 system control register or J-Link serial number.' >&2
    exit 1
fi

# Keep the board's debug and boot settings. Select SysRAM1 at address zero and reset into it.
reset_ctrl=$(printf '0x%04X' "$(( (0x$ctrl & 0xFFFC) | 0x8002 ))")
cat > .out/da14531-load.jlink <<EOF
exec DisableAutoUpdateFW
exec InhibitConnectRetries = 1
connect
halt
loadfile $image 0x07FC0000 noreset
verifybin $image 0x07FC0000
w2 0x50000012 $reset_ctrl
exit
EOF

run_jlink -USB "$serial" -CommandFile .out/da14531-load.jlink
