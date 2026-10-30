#!/usr/bin/env python3
"""Package the runnable website and editable project; verify all archived bytes."""
import argparse
import hashlib
from pathlib import Path
import zipfile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path,
                        default=Path('PIC18-Board-Lab-Simulation-Realistic.zip'))
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    output = args.output.resolve()
    excluded = {'node_modules', '.git', '__pycache__', '.pytest_cache'}
    files = sorted(path for path in root.rglob('*')
                   if path.is_file() and not excluded.intersection(path.relative_to(root).parts)
                   and path.suffix.lower() not in {'.log', '.zip', '.pyc'}
                   and path.resolve() != output)
    hashes = {}
    with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in files:
            name = root.name + '/' + path.relative_to(root).as_posix()
            content = path.read_bytes()
            archive.writestr(name, content)
            hashes[name] = hashlib.sha256(content).digest()
    with zipfile.ZipFile(output) as archive:
        bad = archive.testzip()
        if bad is not None:
            raise RuntimeError('Archive CRC failed: ' + bad)
        if set(archive.namelist()) != set(hashes):
            raise RuntimeError('Archive file inventory differs from source')
        for name, expected in hashes.items():
            if hashlib.sha256(archive.read(name)).digest() != expected:
                raise RuntimeError('Archive content differs: ' + name)
    print(f'Verified {len(files)} files (CRC and SHA-256): {output}')
    print(f'{output.stat().st_size:,} bytes')
    print('Archive SHA-256: ' + hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
