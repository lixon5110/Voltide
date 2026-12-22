"""Regenerate the macOS .icns resource from the app's vector mark with Inkscape."""
import struct
import subprocess
from pathlib import Path
root = Path(__file__).resolve().parents[1]
work = root / 'build' / 'icon'
work.mkdir(parents=True, exist_ok=True)
art = (root / 'UI/mark.svg').read_text().split('>', 1)[1].rsplit('</svg>', 1)[0]
svg = work / 'icon.svg'
svg.write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <filter id="blur"><feGaussianBlur stdDeviation="18"/></filter>
  </defs>
  <rect x="106" y="130" width="812" height="812" rx="204" fill="#242734" opacity=".22" filter="url(#blur)"/>
  <g transform="translate(92 92) scale(8.4)" fill="none">''' + art + '</g></svg>')
data = b''
for size, names in [(16,['icp4']),(32,['icp5','ic11']),(64,['icp6','ic12']),
                    (128,['ic07']),(256,['ic08','ic13']),(512,['ic09','ic14']),(1024,['ic10'])]:
    out = work / (str(size)+'.png')
    subprocess.run(['inkscape',str(svg),'-w',str(size),'-o',str(out)],check=True)
    png = out.read_bytes()
    assert png[1:4] == b'PNG'
    for name in names:
        data += struct.pack('>4sI',name.encode(),len(png)+8) + png
(root / 'Resources/AppIcon.icns').write_bytes(struct.pack('>4sI',b'icns',len(data)+8) + data)
