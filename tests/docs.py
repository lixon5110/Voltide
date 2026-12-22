"""Check the release download matrix and all local documentation references."""
import plistlib
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
info = plistlib.loads((root / "Resources/Info.plist").read_bytes())
version = info["CFBundleShortVersionString"]
assert set(info["CFBundleLocalizations"]) == {"en", "ja", "zh-Hans"}
targets = {"SHA256SUMS.txt", "Voltide-preview.html"}
for arch in ["arm64", "intel-x86_64", "universal"]:
    for ext in ["dmg", "zip"]:
        targets.add(f"Voltide-{version}-{arch}.{ext}")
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
        assert downloads == targets, (file, downloads ^ targets)
    if file in readmes:
        for other in readmes - {file}:
            assert other in doc, (file, other)
print("Verified the three READMEs, guides, release notes and eight download links.")
