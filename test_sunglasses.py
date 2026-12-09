import numpy as np
import pytest
from sunglasses import STYLES, SunglassesTracker, make_style, composite_glasses, apply_sunglasses

@pytest.mark.parametrize('style', STYLES)
def test_style_and_composite(style):
    overlay = make_style(style)
    assert overlay.shape == (160,360,4)
    assert overlay[0,0,3] == 0
    assert overlay[:,:,3].max() == 255
    image = np.full((240,320,3),180,np.uint8)
    out = composite_glasses(image,overlay,(110,100),(210,120))
    assert out.shape == image.shape
    assert np.any(out != image)
    assert np.all(out[0,0] == image[0,0])
    assert np.all(image == 180)

def test_zero_opacity():
    image = np.full((100,100,3),150,np.uint8)
    assert np.array_equal(image,composite_glasses(image,make_style('Classic'),(30,40),(70,40),opacity=0))

def test_no_face():
    image = np.zeros((200,200,3),np.uint8)
    out,info = apply_sunglasses(image)
    assert info == {'faces':0,'eye_aligned':0,'estimated':0}
    assert np.array_equal(out,image)

def test_clipping():
    image = np.zeros((100,100,3),np.uint8)
    out = composite_glasses(image,make_style('Neon'),(-10,5),(30,15))
    assert out.shape == image.shape
    assert np.any(out)

def test_invalid_image():
    with pytest.raises(ValueError): apply_sunglasses(None)

def test_tracker_hold_and_smoothing(monkeypatch):
    tracker = SunglassesTracker(smoothing=0.5, hold_frames=2, detect_width=320)
    frame = np.full((240, 320, 3), 128, np.uint8)
    calls = iter([
        (np.zeros((240, 320), np.uint8), [(80, 40, 120, 120)]),
        (np.zeros((240, 320), np.uint8), [(100, 40, 120, 120)]),
        (np.zeros((240, 320), np.uint8), []),
        (np.zeros((240, 320), np.uint8), []),
        (np.zeros((240, 320), np.uint8), []),
    ])
    monkeypatch.setattr('sunglasses.detect_faces', lambda img: next(calls))
    monkeypatch.setattr('sunglasses.eye_positions', lambda g, f: ((f[0] + 35, f[1] + 50), (f[0] + 85, f[1] + 50), True))

    _, info1 = tracker.process(frame, style='Classic')
    _, info2 = tracker.process(frame, style='Classic')
    assert info1['faces'] == 1 and info2['faces'] == 1
    assert tracker._tracks[0]['left'][0] == pytest.approx(125.0)

    # Held for 2 missed frames, cleared on the 3rd.
    assert tracker.process(frame)[1]['faces'] == 1
    assert tracker.process(frame)[1]['faces'] == 1
    assert tracker.process(frame)[1]['faces'] == 0
