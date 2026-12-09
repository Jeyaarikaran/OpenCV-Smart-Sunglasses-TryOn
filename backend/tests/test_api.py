"""Integration tests for the FastAPI OCTO VISION backend (`backend/app/main.py`)."""
import io
from pathlib import Path
import sys
from fastapi.testclient import TestClient
from PIL import Image

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_health_and_system_info():
    res = client.get('/api/health')
    assert res.status_code == 200
    assert res.json()['status'] == 'ok'

    info = client.get('/api/v1/system/info')
    assert info.status_code == 200
    data = info.json()
    assert data['catalogCount'] >= 20
    assert 'opencvVersion' in data


def test_eyewear_catalog_and_detail_endpoints():
    res = client.get('/api/v1/eyewear')
    assert res.status_code == 200
    payload = res.json()
    assert payload['count'] >= 20

    filtered = client.get('/api/v1/eyewear', params={'category': 'Aviator'})
    assert filtered.status_code == 200
    assert filtered.json()['count'] >= 1

    detail = client.get('/api/v1/eyewear/01')
    assert detail.status_code == 200
    assert detail.json()['name'] == 'Classic Wayfarer'

    missing = client.get('/api/v1/eyewear/does-not-exist')
    assert missing.status_code == 404


def test_recommendations_endpoint():
    res = client.post(
        '/api/v1/recommendations',
        json={
            'widthToLengthRatio': 0.94,
            'jawToForeheadRatio': 0.92,
            'cheekToJawRatio': 1.08,
            'symmetryScore': 0.96,
            'preferredCategories': ['Aviator'],
            'preferredMaterials': ['gold-metal'],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body['estimatedShape'] == 'Square'
    assert len(body['topRecommendations']) == 4
    assert len(body['alternatives']) == 4
    assert len(body['limitations']) >= 2


def test_image_process_validation_and_execution():
    bad = client.post(
        '/api/v1/image/process',
        files={'file': ('bad.png', b'corrupted-bytes', 'image/png')},
        data={'eyewear_id': '01'},
    )
    assert bad.status_code == 400

    img = Image.new('RGB', (240, 240), color=(140, 150, 160))
    buf = io.BytesIO()
    img.save(buf, format='PNG')

    ok = client.post(
        '/api/v1/image/process',
        files={'file': ('blank.png', buf.getvalue(), 'image/png')},
        data={'eyewear_id': '02', 'scale': '1.0', 'lens_opacity': '0.8'},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body['eyewearId'] == '02'
    assert body['facesDetected'] == 0
    assert len(body['imageBase64Png']) > 50
