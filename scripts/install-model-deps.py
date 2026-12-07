"""Install model dependencies, optionally replacing the pinned MobileSAM URL with a local ZIP."""
import argparse
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tempfile
import zipfile

REV = '01ea8d0f5590082f0c1ceb0a3e2272593f20154b'
PIN = f'https://github.com/ChaoningZhang/MobileSAM/archive/{REV}.zip'

def install(runner, archive=None, constraint=None):
    req = runner / 'requirements-models.txt'
    if archive is None:
        args = [sys.executable, '-m', 'pip', 'install', '-r', str(req), '-r', 'requirements-dev.txt']
        if constraint: args += ['-c', str(constraint)]
        subprocess.run(args, cwd=runner, check=True)
        return
    archive = archive.resolve(strict=True)
    with zipfile.ZipFile(archive) as z:
        names = [PurePosixPath(n) for n in z.namelist()]
        if any(n.is_absolute() or '..' in n.parts or '\\' in str(n) or ':' in str(n) for n in names):
            raise ValueError('Unsafe archive path')
        roots = {n.parts[0] for n in names if n.parts}
        if len(roots) != 1 or next(iter(roots)).lower() != f'mobilesam-{REV}'.lower():
            raise ValueError('Expected official MobileSAM ZIP for pinned revision ' + REV)
        root = next(iter(roots))
        for rel in ('setup.py', 'mobile_sam/__init__.py'):
            if f'{root}/{rel}' not in z.namelist(): raise ValueError('Missing ' + rel)
    text = req.read_text(encoding='utf-8-sig')
    if text.count(PIN) != 1: raise ValueError('Expected exactly one pinned MobileSAM URL')
    tmp = None
    try:
        # Relative -r requirements.txt remains relative to ai-runner.
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', suffix='.txt', prefix='.requirements-mobilesam-', dir=runner, delete=False) as f:
            tmp = Path(f.name)
            f.write(text.replace(PIN, archive.as_uri()))
        args = [sys.executable, '-m', 'pip', 'install', '-r', str(tmp), '-r', 'requirements-dev.txt']
        if constraint: args += ['-c', str(constraint)]
        subprocess.run(args, cwd=runner, check=True)
    finally:
        if tmp: tmp.unlink(missing_ok=True)

def main():
    p = argparse.ArgumentParser()
    p.add_argument('--runner', type=Path, required=True)
    p.add_argument('--archive', type=Path)
    p.add_argument('--constraint', type=Path)
    a = p.parse_args()
    install(a.runner.resolve(strict=True), a.archive, a.constraint)

if __name__ == '__main__': main()
