#!/bin/sh
# Only the daemon installed by this app is touched. Never stop another batt service.
set -eu
test "$(/usr/bin/id -u)" = 0
label=io.github.lixon5110.Voltide.batt
dir=/Library/PrivilegedHelperTools/io.github.lixon5110.Voltide
plist=/Library/LaunchDaemons/$label.plist
socket=$dir/batt.sock
test -d "$dir" && test ! -L "$dir" && test -f "$plist" && test ! -L "$plist" || exit 10
test "$(/usr/bin/stat -f %u "$dir")" = 0
test "$(/usr/libexec/PlistBuddy -c 'Print :Label' "$plist")" = "$label"
if /bin/launchctl print "system/$label" >/dev/null 2>&1; then
    # A graceful bootout releases charge controls and restores wall power.
    # Explicitly release persistent native limits first if the service is healthy.
    if [ -S "$socket" ] && /usr/bin/curl -q -fsS --noproxy '*' --max-time 3 \
          --unix-socket "$socket" http://localhost/config >/dev/null; then
        /usr/bin/curl -q -fsS --noproxy '*' --max-time 5 --unix-socket "$socket" \
            -X PUT -H 'Content-Type: application/json' -d '100' http://localhost/limit >/dev/null
    fi
    /bin/launchctl bootout "system/$label"
fi
/bin/rm -f "$plist" "$dir/batt" "$dir/LICENSE" "$socket" "$dir/batt.json" \
    "$dir/batt.sleep.json" "$dir/batt.state.json"
/bin/rmdir "$dir" || true
