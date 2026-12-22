"""Validate the exact installer manifest and optional archive, never run the service."""
import hashlib
import io
import json
from pathlib import Path
import plistlib
import re
import struct
import subprocess
import sys
import tarfile

installer = Path("Service/install.sh").read_text()
remover = Path("Service/uninstall.sh").read_text()
bundle = plistlib.loads(Path("Resources/Info.plist").read_bytes())
identifier = bundle["CFBundleIdentifier"]
name = identifier + ".batt"
directory = "/Library/PrivilegedHelperTools/" + identifier
socket = directory + "/batt.sock"
for source in [installer, remover]:
    assert "label=" + name + "\n" in source
    assert "dir=" + directory + "\n" in source
    assert "plist=/Library/LaunchDaemons/$label.plist" in source
    assert 'socket=$dir/batt.sock' in source
    assert 'test "$(/usr/bin/id -u)" = 0' in source
assert len(socket.encode()) < 104
assert 'chown root:admin "$dir"' in installer and 'chmod 0710 "$dir"' in installer
header = Path("Native/LocalHTTP.h").read_text()
assert '#define VT_MANAGED_DIR "' + directory + '"' in header
assert '#define VT_MANAGED_SOCKET VT_MANAGED_DIR "/batt.sock"' in header
manifest = installer.split("<<PLIST\n",1)[1].split("\nPLIST",1)[0]
for k, v in {"$label":name,"$dir":directory,"$socket":socket}.items():
    manifest = manifest.replace(k,v)
plist = plistlib.loads(manifest.encode())
assert plist["Label"] == name and plist["RunAtLoad"] and plist["KeepAlive"]
assert plist["ProgramArguments"] == [
    directory + "/batt", "daemon", "--config=" + directory + "/batt.json",
    "--daemon-socket=" + socket, "--always-allow-non-root-access", "--log-level=warn"
]
config = next(line.split("'")[1] for line in installer.splitlines() if line.endswith(" > batt.json"))
assert json.loads(config) == {
    "limit":80, "lowerLimitDelta":5, "controlMagSafeLED":"disabled", "preventIdleSleep":False,
    "disableChargingPreSleep":True, "preventSystemSleep":False, "preventSleepOnAdapterDisable":False
}
pins = {file:sha for sha,file in re.findall(r"echo '([a-f0-9]{64})  ([a-z.]+)'",installer)}
assert set(pins) == {"batt.tar.gz","batt"}
assert installer.index(pins["batt.tar.gz"]) < installer.index("/usr/bin/tar")
assert installer.index(pins["batt"]) < installer.index("launchctl bootstrap")
url = re.search(r"^url=(\S+)$",installer,re.M)[1]
assert url == "https://github.com/charlie0129/batt/releases/download/v0.10.0/batt-v0.10.0-darwin-arm64.tar.gz"
print("Validated the launchd manifest, socket path, permissions and default charging settings.")

if len(sys.argv) == 2:
    if sys.argv[1] == "--download":
        archive = subprocess.check_output(["curl","-q","-fsSL","--proto","=https","--proto-redir","=https",
            "--retry","2","--connect-timeout","15","--max-time","90","--max-filesize","5000000",url])
    else:
        archive = Path(sys.argv[1]).read_bytes()
    assert hashlib.sha256(archive).hexdigest() == pins["batt.tar.gz"]
    with tarfile.open(fileobj=io.BytesIO(archive),mode="r:gz") as tar:
        binary = tar.extractfile("batt").read()
        assert b"GNU GENERAL PUBLIC LICENSE" in tar.extractfile("LICENSE").read()
    assert hashlib.sha256(binary).hexdigest() == pins["batt"]
    magic, arch, _, file_type, num_commands = struct.unpack_from("<5I",binary)
    assert (magic,arch,file_type) == (0xfeedfacf,0x100000c,2)
    offset, minimum = 32, None
    for _ in range(num_commands):
        command, size = struct.unpack_from("<II",binary,offset)
        if command in [0x24,0x32]:
            minimum = struct.unpack_from("<I",binary,offset+(8 if command==0x24 else 12))[0]
        offset += size
    assert minimum is not None and minimum <= 13 << 16
    print("Verified the upstream archive, license, arm64 executable, minimum OS and both SHA-256 pins.")
