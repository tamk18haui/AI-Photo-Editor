"""Check exact three V4 checkpoint files; stage only on explicit --stage."""
import argparse
import hashlib
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
MODELS = {
    'ai-runner/weights/mobilesam/mobile_sam.pt': (40728226, 'git-blob-sha1', '7ef2d090979fd9853adf17b7a99c8b94a1c5a6a7'),
    'ai-runner/gfpgan/weights/detection_Resnet50_Final.pth': (109497761, 'sha256-local', '6d1de9c2944f2ccddca5f5e010ea5ae64a39845a86311af6fdf30841b0a5a16d'),
    'ai-runner/gfpgan/weights/parsing_parsenet.pth': (85331193, 'sha256-local', '3d558d8d0e42c20224f13cf5a29c79eba2d59913419f945545d8cf7b72920de2'),
}

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()

def check_file(path, spec):
    size, algo, expected = spec
    if not path.is_file() or path.stat().st_size != size: raise ValueError(f'Missing or wrong size: {path}')
    sha = hashlib.sha256(); blob = hashlib.sha1(f'blob {size}\0'.encode())
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024*1024), b''):
            sha.update(chunk); blob.update(chunk)
    actual = blob.hexdigest() if algo == 'git-blob-sha1' else sha.hexdigest()
    if actual != expected: raise ValueError(f'Hash mismatch: {path}; {algo}={actual}')
    return sha.hexdigest()

def main():
    p = argparse.ArgumentParser(); p.add_argument('--stage', action='store_true'); a = p.parse_args()
    git('lfs','version')
    if Path(git('rev-parse','--show-toplevel')).resolve() != ROOT: raise RuntimeError('Unexpected repo root')
    hashes = {}
    for name, spec in MODELS.items():
        f = ROOT/name
        if not f.resolve().is_relative_to(ROOT): raise ValueError('Checkpoint outside repository')
        hashes[name] = check_file(f, spec)
        if not git('check-attr','filter','--',name).endswith(': filter: lfs'): raise RuntimeError('LFS filter not set: '+name)
        print(f'OK {name} | {spec[0]:,} bytes | sha256={hashes[name]}', flush=True)
    if not a.stage:
        print('CHECK PASS. Nothing staged. Confirm redistribution rights and LFS quota before --stage.'); return
    # Avoid altering a preexisting staged change to any of these files.
    staged = set(git('diff','--cached','--name-only').splitlines())
    if staged.intersection(MODELS): raise RuntimeError('Model already staged; review git index first')
    try:
        git('add','-f','--',*MODELS)
        for name, sha in hashes.items():
            # cat-file size check avoids reading a raw 100 MB blob into memory if LFS is misconfigured.
            if int(git('cat-file','-s',':'+name)) > 1024: raise RuntimeError('Not an LFS pointer: '+name)
            ptr = git('show',':'+name)
            if not ptr.startswith('version https://git-lfs.github.com/spec/v1') or f'oid sha256:{sha}' not in ptr.splitlines() or f'size {MODELS[name][0]}' not in ptr.splitlines():
                raise RuntimeError('Invalid LFS pointer: '+name)
    except BaseException:
        subprocess.run(['git','reset','HEAD','--',*MODELS],cwd=ROOT,check=False)
        raise
    print('LFS STAGE PASS. Three model pointers staged; no commit or push.')

if __name__ == '__main__': main()
