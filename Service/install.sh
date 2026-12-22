#!/bin/sh
# Embedded in Voltide at build time. No user paths, shell snippets or URL parameters.
set -eu
umask 077
test "$(/usr/bin/id -u)" = 0
test "$(/usr/sbin/sysctl -n hw.optional.arm64)" = 1

label=io.github.lixon5110.Voltide.batt
dir=/Library/PrivilegedHelperTools/io.github.lixon5110.Voltide
plist=/Library/LaunchDaemons/$label.plist
socket=$dir/batt.sock
for conflict in "$dir" "$plist" /var/run/batt.sock \
    /Library/LaunchDaemons/cc.chlc.batt.plist /Library/LaunchDaemons/homebrew.mxcl.batt.plist
do
    if [ -e "$conflict" ] || [ -L "$conflict" ]; then exit 10; fi
done
if [ ! -d /Library/PrivilegedHelperTools ]; then
    /usr/bin/install -d -o root -g wheel -m 755 /Library/PrivilegedHelperTools
fi
# Exclusive creation in a system-owned directory. Only local administrators
# may traverse it to reach the Unix socket, even though batt chmods the socket.
mkdir "$dir"
bootstrapped=0
cleanup() {
    if [ "$bootstrapped" = 1 ]; then
        /bin/launchctl bootout "system/$label" || return 1
    fi
    /bin/rm -f "$plist" "$dir/batt" "$dir/LICENSE" "$dir/batt.tar.gz" \
        "$socket" "$dir/batt.json" "$dir/batt.sleep.json" "$dir/batt.state.json"
    /bin/rmdir "$dir" || true
}
trap cleanup EXIT
chown root:admin "$dir"
chmod 0710 "$dir"
cd "$dir"
url=https://github.com/charlie0129/batt/releases/download/v0.10.0/batt-v0.10.0-darwin-arm64.tar.gz
/usr/bin/curl -q -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 15 \
    --max-time 120 --max-filesize 5000000 -o batt.tar.gz "$url" || exit 61
echo 'fe4e3900c3388278c3af0892ae17dae12f800667bad24ce538ffda2e811f0d8f  batt.tar.gz' | /usr/bin/shasum -a 256 -c - || exit 62
/usr/bin/tar -xOf batt.tar.gz batt > batt || exit 62
/usr/bin/tar -xOf batt.tar.gz LICENSE > LICENSE || exit 62
echo '5c2106741d881844ed6fbaf656a61f58c16bea2cbed93270ee75203f9af65100  batt' | /usr/bin/shasum -a 256 -c - || exit 62
/bin/rm batt.tar.gz
chmod 0700 batt
echo '{"limit":80,"lowerLimitDelta":5,"controlMagSafeLED":"disabled","preventIdleSleep":false,"disableChargingPreSleep":true,"preventSystemSleep":false,"preventSleepOnAdapterDisable":false}' > batt.json
cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array>
    <string>$dir/batt</string><string>daemon</string>
    <string>--config=$dir/batt.json</string>
    <string>--daemon-socket=$socket</string>
    <string>--always-allow-non-root-access</string>
    <string>--log-level=warn</string>
  </array>
  <key>ProcessType</key><string>Interactive</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>15</integer>
</dict></plist>
PLIST
chown root:wheel "$plist"
chmod 0644 "$plist"
/usr/bin/plutil -lint "$plist"
/bin/launchctl bootstrap system "$plist" || exit 64
bootstrapped=1
i=0
while [ "$i" -lt 15 ]; do
    if [ -S "$socket" ] && /usr/bin/curl -q -fsS --noproxy '*' --max-time 2 \
        --unix-socket "$socket" http://localhost/compatibility |
        /usr/bin/grep -Eq '"chargingControl"[[:space:]]*:[[:space:]]*true'; then
        trap - EXIT
        exit 0
    fi
    i=$((i+1))
    /bin/sleep 1
done
exit 12
