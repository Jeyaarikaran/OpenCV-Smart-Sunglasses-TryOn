"""V2.0 Legacy Baseline — Enhanced Streamlit AR Photo Studio."""
import atexit
from datetime import datetime
import os
import threading
import time
import cv2
import numpy as np
import streamlit as st
from sunglasses import STYLES, SunglassesTracker, apply_sunglasses, make_style

st.set_page_config(
    page_title='Sturdy Octo Disco | AR Eyewear Studio (V2 Legacy)',
    page_icon='🕶️',
    layout='wide',
    initial_sidebar_state='expanded',
)

STYLE_META = {
    'Classic': {'tag': 'Wayfarer Matte', 'accent': '#94A3B8', 'bg_top': (36, 26, 20), 'bg_bot': (18, 13, 10)},
    'Aviator': {'tag': 'Gold Teardrop', 'accent': '#FBBF24', 'bg_top': (22, 38, 48), 'bg_bot': (12, 20, 28)},
    'Round': {'tag': 'Vintage Panto', 'accent': '#FB7185', 'bg_top': (46, 24, 34), 'bg_bot': (22, 12, 18)},
    'Neon': {'tag': 'Cyber Mirror', 'accent': '#E879F9', 'bg_top': (54, 18, 52), 'bg_bot': (16, 28, 48)},
}

MODES = {
    'Live Studio': 'Real-time webcam AR eyewear tracking',
    'Upload Photo': 'High-resolution portrait enhancement',
    'Camera Snapshot': 'Browser shutter capture & compare',
}


class CameraStream:
    """Thread-safe background webcam reader."""

    def __init__(self):
        self._lock = threading.Lock()
        self._cap = None
        self._thread = None
        self._running = False
        self._opening = False
        self._frame = None
        self._seq = 0
        self._camera_index = None
        self._error = None

    def start(self, index):
        with self._lock:
            if self._running and self._camera_index == index:
                return
        self.stop()
        with self._lock:
            self._running = True
            self._opening = True
            self._camera_index = index
            self._frame = None
            self._seq = 0
            self._error = None
            self._thread = threading.Thread(target=self._worker, args=(index,), daemon=True)
            self._thread.start()

    def _worker(self, index):
        cap = None
        try:
            if os.name == 'nt':
                cap = cv2.VideoCapture(index, cv2.CAP_DSHOW)
                if not cap.isOpened():
                    cap.release()
                    cap = cv2.VideoCapture(index)
            else:
                cap = cv2.VideoCapture(index)
            if not cap.isOpened():
                with self._lock:
                    self._error = f'Could not open camera {index}.'
                    self._running = False
                    self._opening = False
                return
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            with self._lock:
                self._cap = cap
                self._opening = False
            while True:
                with self._lock:
                    if not self._running:
                        break
                ok, frame = cap.read()
                if ok and frame is not None:
                    with self._lock:
                        self._frame = frame
                        self._seq += 1
                else:
                    time.sleep(0.02)
        finally:
            if cap is not None:
                cap.release()
            with self._lock:
                self._cap = None
                self._opening = False

    def read(self):
        with self._lock:
            frame = None if self._frame is None else self._frame.copy()
            return self._running, frame, self._seq, self._error, self._opening

    def stop(self):
        with self._lock:
            self._running = False
            self._opening = False
            thread = self._thread
            self._thread = None
        if thread is not None and thread.is_alive():
            thread.join(timeout=1.0)


@st.cache_resource
def _get_camera_stream():
    stream = CameraStream()
    atexit.register(stream.stop)
    return stream


if 'style' not in st.session_state:
    st.session_state.style = STYLES[0]
if 'live_active' not in st.session_state:
    st.session_state.live_active = False
if 'tracker' not in st.session_state:
    st.session_state.tracker = SunglassesTracker()

stream = _get_camera_stream()
st.title('🕶️ Sturdy Octo Disco — V2.0 Legacy')
style = st.sidebar.selectbox('Style', STYLES)
size = st.sidebar.slider('Scale', 0.5, 1.5, 1.0, 0.05)
opacity = st.sidebar.slider('Opacity', 0.0, 1.0, 0.95, 0.05)
mode = st.radio('Mode', list(MODES.keys()), horizontal=True)

if mode != 'Live Studio' or not st.session_state.live_active:
    stream.stop()

if mode == 'Live Studio':
    if st.button('Toggle Camera'):
        st.session_state.live_active = not st.session_state.live_active
        if st.session_state.live_active:
            stream.start(0)
        else:
            stream.stop()
        st.rerun()

    @st.fragment(run_every=0.05)
    def _live():
        if not st.session_state.live_active:
            return
        _, frame, _, err, _ = stream.read()
        if err:
            st.error(err)
            return
        if frame is not None:
            res, _ = st.session_state.tracker.process(cv2.flip(frame, 1), style, size, opacity)
            st.image(res, channels='BGR', output_format='JPEG', width='stretch')

    if st.session_state.live_active:
        _live()
else:
    up = st.file_uploader('Upload photo', type=['jpg', 'jpeg', 'png'])
    if up is not None:
        img = cv2.imdecode(np.frombuffer(up.getvalue(), np.uint8), cv2.IMREAD_COLOR)
        if img is not None:
            res, _ = apply_sunglasses(img, style, size, opacity)
            st.image(res, channels='BGR', width='stretch')
