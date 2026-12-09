"""Generate high-resolution SVG front assets, thumbnails, and optional PNG masks from eyewear_catalog.json."""
from pathlib import Path
import json
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = REPO_ROOT / 'backend' / 'app' / 'data' / 'eyewear_catalog.json'
PUBLIC_ASSETS = REPO_ROOT / 'frontend' / 'public' / 'assets'

FRAME_PALETTE = {
    'black': ('#1F2430', '#0F131B', '#64748B'),
    'gold': ('#EAB308', '#A16207', '#FEF08A'),
    'silver': ('#E2E8F0', '#94A3B8', '#FFFFFF'),
    'brown': ('#7C4A2D', '#4A2816', '#C28A5B'),
    'white': ('#F8FAFC', '#CBD5E1', '#FFFFFF'),
    'blue': ('#3B82F6', '#1D4ED8', '#93C5FD'),
    'green': ('#22C55E', '#15803D', '#86EFAC'),
    'burgundy': ('#9F1239', '#4C0519', '#FDA4AF'),
    'rose-gold': ('#F4A28C', '#B46958', '#FDE2D8'),
    'transparent': ('#E2E8F0', '#94A3B8', '#FFFFFF'),
}

LENS_PALETTE = {
    'classic-black': ('#090D16', '#273043', 0.88),
    'smoke-gray': ('#334155', '#64748B', 0.78),
    'brown': ('#451A03', '#92400E', 0.80),
    'green': ('#064E3B', '#15803D', 0.80),
    'blue': ('#1E3A8A', '#0284C7', 0.82),
    'yellow': ('#B45309', '#FACC15', 0.72),
    'amber': ('#7C2D12', '#F59E0B', 0.76),
    'purple': ('#581C87', '#A855F7', 0.78),
    'gradient': ('#312E81', '#EC4899', 0.78),
    'mirrored': ('#0891B2', '#67E8F9', 0.88),
    'clear-fashion': ('#CBD5E1', '#F8FAFC', 0.34),
}


def build_svg(item: dict, with_backdrop: bool = False) -> str:
    f_top, f_bot, f_hi = FRAME_PALETTE.get(item['defaultColor'], FRAME_PALETTE['black'])
    l_top, l_bot, l_op = LENS_PALETTE.get(item['defaultLensTint'], LENS_PALETTE['classic-black'])
    frame_op = 0.52 if item['materialType'] == 'transparent-plastic' else 1.0
    thick = item['frameThickness']
    rim_style = item['rimStyle']

    backdrop = ''
    if with_backdrop:
        backdrop = (
            '<defs><radialGradient id="cardBg" cx="50%" cy="45%" r="65%">'
            '<stop offset="0%" stop-color="#1E293B"/>'
            '<stop offset="100%" stop-color="#0B1120"/>'
            '</radialGradient></defs>'
            '<rect width="1000" height="440" rx="36" fill="url(#cardBg)"/>'
        )

    brow = f'<path d="{item["browBarPath"]}" fill="none" stroke="url(#frameGrad)" stroke-width="{max(5, thick - 4)}" stroke-linecap="round"/>' if item.get('browBarPath') else ''
    nose_pads = ''
    if item.get('hasNosePads'):
        nose_pads = (
            '<ellipse cx="456" cy="212" rx="8" ry="15" fill="#E2E8F0" fill-opacity="0.55" stroke="#94A3B8" stroke-width="2"/>'
            '<ellipse cx="544" cy="212" rx="8" ry="15" fill="#E2E8F0" fill-opacity="0.55" stroke="#94A3B8" stroke-width="2"/>'
        )

    lens_paths = f'<path d="{item["leftLensPath"]}" fill="url(#lensGrad)" fill-opacity="{l_op}"/>'
    if rim_style != 'shield':
        lens_paths += f'<path d="{item["rightLensPath"]}" fill="url(#lensGrad)" fill-opacity="{l_op}"/>'

    rim_stroke = max(3, thick)
    rim_paths = ''
    if rim_style == 'rimless':
        rim_paths = (
            f'<path d="{item["leftLensPath"]}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3"/>'
            f'<path d="{item["rightLensPath"]}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3"/>'
        )
    elif rim_style == 'shield':
        rim_paths = f'<path d="{item["leftLensPath"]}" fill="none" stroke="url(#frameGrad)" stroke-width="{rim_stroke}" stroke-linejoin="round"/>'
    else:
        rim_paths = (
            f'<path d="{item["leftLensPath"]}" fill="none" stroke="url(#frameGrad)" stroke-width="{rim_stroke}" stroke-linejoin="round" stroke-opacity="{frame_op}"/>'
            f'<path d="{item["rightLensPath"]}" fill="none" stroke="url(#frameGrad)" stroke-width="{rim_stroke}" stroke-linejoin="round" stroke-opacity="{frame_op}"/>'
        )

    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 440" width="1000" height="440">
  {backdrop}
  <defs>
    <linearGradient id="frameGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{f_hi}"/>
      <stop offset="35%" stop-color="{f_top}"/>
      <stop offset="100%" stop-color="{f_bot}"/>
    </linearGradient>
    <linearGradient id="lensGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{l_top}"/>
      <stop offset="100%" stop-color="{l_bot}"/>
    </linearGradient>
  </defs>
  <g stroke-linecap="round" stroke-linejoin="round">
    <path d="{item["templeLeftPath"]}" fill="none" stroke="url(#frameGrad)" stroke-width="{max(7, thick - 2)}" stroke-opacity="{frame_op}"/>
    <path d="{item["templeRightPath"]}" fill="none" stroke="url(#frameGrad)" stroke-width="{max(7, thick - 2)}" stroke-opacity="{frame_op}"/>
    {nose_pads}
    {lens_paths}
    {rim_paths}
    <path d="{item["bridgePath"]}" fill="none" stroke="url(#frameGrad)" stroke-width="{max(6, thick - 4)}" stroke-opacity="{frame_op}"/>
    {brow}
  </g>
</svg>
'''


def main() -> int:
    if not CATALOG_PATH.exists():
        print(f'Catalog not found: {CATALOG_PATH}', file=sys.stderr)
        return 1

    items = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    eyewear_dir = PUBLIC_ASSETS / 'eyewear'
    thumb_dir = PUBLIC_ASSETS / 'thumbnails'
    eyewear_dir.mkdir(parents=True, exist_ok=True)
    thumb_dir.mkdir(parents=True, exist_ok=True)

    for item in items:
        front_rel = item['frontAssetPath'].lstrip('/')
        thumb_rel = item['thumbnailPath'].lstrip('/')
        (REPO_ROOT / 'frontend' / 'public' / front_rel).write_text(build_svg(item, with_backdrop=False), encoding='utf-8')
        (REPO_ROOT / 'frontend' / 'public' / thumb_rel).write_text(build_svg(item, with_backdrop=True), encoding='utf-8')

    print(f'Generated {len(items)} front SVG assets and {len(items)} SVG thumbnails in {PUBLIC_ASSETS}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
