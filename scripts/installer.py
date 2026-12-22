"""Build and verify a Finder window with standard and Retina artwork."""
from pathlib import Path
import sys

from dmgbuild import build_dmg
from ds_store import DSStore

root = Path(__file__).resolve().parents[1]
locations = {"Voltide.app": (186, 260), "Applications": (474, 260)}
size = (660, 434)

def build(image, app):
    assert app.name == "Voltide.app" and app.is_dir()
    build_dmg(str(image), "Voltide", settings={
        "format": "UDZO",
        "filesystem": "HFS+",
        "files": [str(app)],
        "symlinks": {"Applications": "/Applications"},
        "background": str(root / "Artwork" / "Installer.png"),
        "icon": str(root / "Resources" / "AppIcon.icns"),
        "icon_locations": locations,
        "icon_size": 100,
        "text_size": 13,
        "window_rect": ((140, 105), size),
        "default_view": "icon-view",
        "show_icon_preview": True,
    })

def verify(volume):
    with DSStore.open(str(volume / ".DS_Store"), "r") as store:
        for name, point in locations.items():
            assert store[name]["Iloc"] == point
        prefs = store["."]["icvp"]
        assert prefs["iconSize"] == 100 and prefs["backgroundType"] == 2
        assert prefs["backgroundImageAlias"]
        assert f"{{{size[0]}, {size[1]}}}" in store["."]["bwsp"]["WindowBounds"]
    assert (volume / ".background.tiff").stat().st_size > 10000
    assert (volume / ".VolumeIcon.icns").read_bytes() == (root / "Resources" / "AppIcon.icns").read_bytes()
    print("Verified Finder icon locations, background, volume icon and window size.")

if __name__ == "__main__":
    command, *paths = sys.argv[1:]
    {"build": build, "verify": verify}[command](*(Path(path).resolve() for path in paths))
