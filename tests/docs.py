"""Check the release download matrix and all local documentation references."""
import plistlib
import struct
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
info = plistlib.loads((root / "Resources/Info.plist").read_bytes())
version = info["CFBundleShortVersionString"]
assert set(info["CFBundleLocalizations"]) == {"en", "ja", "zh-Hans"}
assert info["VTDefaultLanguage"] == "zh" and info["CFBundleDevelopmentRegion"] == "zh-Hans"
for file in ("package.json", "package-lock.json"):
    assert json.loads((root / file).read_text())["version"] == version
common = {"SHA256SUMS.txt", "Voltide-preview.html"}
editions = {"README.md":"zh-Hans", "README.en.md":"en", "README.ja.md":"ja"}
packages = {}
targets = set(common)
for edition in editions.values():
    names = {f"Voltide-{version}-{edition}-{arch}.{ext}"
             for arch in ("arm64","intel-x86_64","universal") for ext in ("dmg","zip")}
    packages[edition] = names | common
    targets.update(names)
    suffix = "" if edition=="zh-Hans" else "-"+edition
    for scale, dim in (("", (660,434)), ("@2x", (1320,868))):
        bitmap = (root / "Artwork" / f"Installer{suffix}{scale}.png").read_bytes()
        assert bitmap.startswith(b"\x89PNG") and struct.unpack_from(">II",bitmap,16) == dim
assert len(targets) == 20
base = "https://github.com/lixon5110/Voltide/releases/download/"
readmes = {"README.md", "README.en.md", "README.ja.md"}
guides = {"docs/guide.md", "docs/guide.en.md", "docs/guide.ja.md"}
notes = f"docs/release-{version}.md"
for file in sorted(readmes | guides | {notes, "docs/development.md"}):
    path = root / file
    doc = path.read_text(encoding="utf-8")
    refs = re.findall(r'(?:href|src|srcset)="([^"]+)"|\]\(([^)]+)\)', doc)
    downloads = set()
    for html, md in refs:
        url = html or md
        if url.startswith(base):
            tag, name = url[len(base):].split("/")
            assert tag == "v"+version, (file, tag)
            downloads.add(name)
        elif not url.startswith(("https://", "#")):
            assert (path.parent / url.split("#")[0]).exists(), (file, url)
    if file in readmes or file == notes:
        expected = targets if file == notes else packages[editions[file]]
        assert downloads == expected, (file, downloads ^ expected)
        assert "MagSafe" in doc and "Dock" in doc and "Developer ID" in doc
    if file in guides:
        assert "continuous" in doc and "⌘6" in doc and "MagSafe" in doc
    if file in readmes:
        for other in readmes - {file}:
            assert other in doc, (file, other)
print("Verified the three READMEs, guides, artwork, release notes and all twenty release files.")
