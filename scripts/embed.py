"""Embed the two fixed administrative actions, never load scripts from a writable directory at runtime."""
from pathlib import Path
import json
root = Path(__file__).resolve().parents[1]
target = root / 'build' / 'ServiceScripts.h'
target.parent.mkdir(exist_ok=True)
with target.open('w') as f:
    for name in ['install', 'uninstall']:
        script = (root / 'Service' / f'{name}.sh').read_text()
        f.write(f'static const char *const VT_{name} =\n')
        f.write('\n'.join(json.dumps(line) for line in script.splitlines(keepends=True)))
        f.write(';\n')
