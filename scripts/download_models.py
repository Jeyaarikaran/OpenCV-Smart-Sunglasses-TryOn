"""Download official MediaPipe Face Landmarker task model and copy local WASM files."""
from pathlib import Path
import shutil
import sys
import urllib.request

REPO_ROOT = Path(__file__).resolve().parents[1]
MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
MODEL_DEST = REPO_ROOT / 'frontend' / 'public' / 'models' / 'face_landmarker.task'
WASM_SRC = REPO_ROOT / 'frontend' / 'node_modules' / '@mediapipe' / 'tasks-vision' / 'wasm'
WASM_DEST = REPO_ROOT / 'frontend' / 'public' / 'wasm'


def download_model() -> None:
    MODEL_DEST.parent.mkdir(parents=True, exist_ok=True)
    if MODEL_DEST.exists() and MODEL_DEST.stat().st_size > 1_000_000:
        print(f'Model already present: {MODEL_DEST} ({MODEL_DEST.stat().st_size} bytes)')
        return
    print(f'Downloading {MODEL_URL} -> {MODEL_DEST}')
    urllib.request.urlretrieve(MODEL_URL, MODEL_DEST)
    size = MODEL_DEST.stat().st_size
    if size < 1_000_000:
        raise RuntimeError(f'Downloaded model appears incomplete ({size} bytes)')
    print(f'Downloaded model verified ({size} bytes).')


def copy_wasm() -> None:
    if not WASM_SRC.exists():
        print(f'Note: {WASM_SRC} not found (run npm install in frontend/ first).')
        return
    WASM_DEST.mkdir(parents=True, exist_ok=True)
    copied = 0
    for item in WASM_SRC.iterdir():
        if item.is_file():
            shutil.copy2(item, WASM_DEST / item.name)
            copied += 1
    print(f'Copied {copied} MediaPipe WASM files to {WASM_DEST}')


def main() -> int:
    try:
        download_model()
        copy_wasm()
    except Exception as exc:
        print(f'Model setup error: {exc}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
