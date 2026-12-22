"""Build and verify a Finder window with standard and Retina artwork."""
from pathlib import Path
import plistlib
import sys

from dmgbuild import build_dmg
from ds_store import DSStore

root = Path(__file__).resolve().parents[1]
locations = {"Voltide.app": (186, 260), "Applications": (474, 260)}
size = (660, 434)

def background(edition):
    suffix = {"zh-Hans": "", "ja": "-ja", "en": "-en"}[edition]
    return root / "Artwork" / f"Installer{suffix}.png"


def check_language(app, edition):
    info = plistlib.loads((app / "Contents/Info.plist").read_bytes())
    assert info["VTDefaultLanguage"] == edition.split("-")[0]
    assert info["CFBundleDevelopmentRegion"] == edition


def build(edition, image, app):
    assert app.name == "Voltide.app" and app.is_dir()
    check_language(app, edition)
    design = background(edition)
    assert design.is_file() and design.with_name(design.stem+"@2x.png").is_file()
    build_dmg(str(image), "Voltide", settings={
        "format": "UDZO",
        "filesystem": "HFS+",
        "files": [str(app)],
        "symlinks": {"Applications": "/Applications"},
        "background": str(design),
        "icon": str(root / "Resources" / "AppIcon.icns"),
        "icon_locations": locations,
        "icon_size": 100,
        "text_size": 13,
        "window_rect": ((140, 105), size),
        "default_view": "icon-view",
        "show_icon_preview": True,
    })

def resolutions(tiff):
    # tiffutil writes a standard TIFF with one directory per resolution.
    assert tiff[:2] in (b"II", b"MM")
    endian = "little" if tiff[:2] == b"II" else "big"

    def integer(start, count=4):
        assert 0 <= start <= len(tiff) - count
        return int.from_bytes(tiff[start:start+count], endian)

    assert integer(2, 2) == 42
    offset, seen, dimensions = integer(4), set(), set()
    while offset:
        assert offset not in seen
        seen.add(offset)
        tags = {}
        count = integer(offset, 2)
        start = offset+2
        for entry in range(start, start + 12*count, 12):
            key = integer(entry, 2)
            if key in (256, 257):
                kind = integer(entry+2, 2)
                assert kind in (3, 4) and integer(entry+4) == 1
                tags[key] = integer(entry+8, 2 if kind == 3 else 4)
        dimensions.add((tags[256], tags[257]))
        offset = integer(start + 12*count)
    return dimensions


def verify(edition, volume):
    check_language(volume / "Voltide.app", edition)
    assert (volume / "Applications").readlink() == Path("/Applications")
    with DSStore.open(str(volume / ".DS_Store"), "r") as store:
        for name, point in locations.items():
            assert store[name]["Iloc"] == point
        prefs = store["."]["icvp"]
        assert prefs["iconSize"] == 100 and prefs["backgroundType"] == 2
        assert prefs["backgroundImageAlias"]
        assert f"{{{size[0]}, {size[1]}}}" in store["."]["bwsp"]["WindowBounds"]
    bitmap = (volume / ".background.tiff").read_bytes()
    assert resolutions(bitmap) == {size, (size[0]*2, size[1]*2)}
    assert (volume / ".VolumeIcon.icns").read_bytes() == (root / "Resources" / "AppIcon.icns").read_bytes()
    print(f"Verified {edition} Finder locations, 1x/2x artwork, Applications, volume icon and size.")

if __name__ == "__main__":
    command, edition, *paths = sys.argv[1:]
    {"build": build, "verify": verify}[command](edition, *(Path(path).resolve() for path in paths))
