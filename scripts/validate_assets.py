"""Validate eyewear_catalog.json integrity, uniqueness, anchors, and generated asset files."""
import json
from pathlib import Path
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = REPO_ROOT / 'backend' / 'app' / 'data' / 'eyewear_catalog.json'
FRONTEND_CATALOG_PATH = REPO_ROOT / 'frontend' / 'src' / 'data' / 'eyewear_catalog.json'
PUBLIC_DIR = REPO_ROOT / 'frontend' / 'public'

REQUIRED_FIELDS = {
    'id', 'slug', 'name', 'category', 'description',
    'thumbnailPath', 'frontAssetPath', 'leftLensCenter', 'rightLensCenter',
    'noseBridgeAnchor', 'leftTempleAnchor', 'rightTempleAnchor',
    'frameWidth', 'frameHeight', 'recommendedScale', 'defaultLensTint',
    'materialType', 'defaultColor', 'availableColors', 'lensTransparency',
    'faceProportions', 'rimStyle', 'frameThickness', 'leftLensPath',
    'rightLensPath', 'bridgePath', 'templeLeftPath', 'templeRightPath',
    'assetSource', 'license',
}


def validate(check_files: bool = True) -> list[str]:
    errors: list[str] = []
    if not CATALOG_PATH.exists():
        return [f'Missing backend catalog: {CATALOG_PATH}']

    backend_items = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    if len(backend_items) < 20:
        errors.append(f'Expected at least 20 eyewear designs, found {len(backend_items)}')

    if FRONTEND_CATALOG_PATH.exists():
        frontend_items = json.loads(FRONTEND_CATALOG_PATH.read_text(encoding='utf-8'))
        if frontend_items != backend_items:
            errors.append('frontend/src/data/eyewear_catalog.json does not match backend/app/data/eyewear_catalog.json')
    else:
        errors.append(f'Missing frontend catalog: {FRONTEND_CATALOG_PATH}')

    seen_ids = set()
    seen_slugs = set()
    for item in backend_items:
        missing = REQUIRED_FIELDS - set(item.keys())
        if missing:
            errors.append(f'Item {item.get("id")} missing fields: {sorted(missing)}')
        item_id = item.get('id')
        slug = item.get('slug')
        if item_id in seen_ids:
            errors.append(f'Duplicate id: {item_id}')
        seen_ids.add(item_id)
        if slug in seen_slugs:
            errors.append(f'Duplicate slug: {slug}')
        seen_slugs.add(slug)

        lx = item['leftLensCenter'][0]
        rx = item['rightLensCenter'][0]
        if not (0 < lx < rx < item['frameWidth']):
            errors.append(f'Invalid lens centers for {item_id}: {lx}, {rx}')

        if check_files:
            for key in ('frontAssetPath', 'thumbnailPath'):
                rel = item[key].lstrip('/')
                target = PUBLIC_DIR / rel
                if not target.exists():
                    errors.append(f'Missing asset file for {item_id} ({key}): {target}')

    return errors


def main() -> int:
    check_files = '--metadata-only' not in sys.argv
    errors = validate(check_files=check_files)
    if errors:
        for err in errors:
            print(f'ERROR: {err}', file=sys.stderr)
        return 1
    print(f'Validated catalog successfully (check_files={check_files}).')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
