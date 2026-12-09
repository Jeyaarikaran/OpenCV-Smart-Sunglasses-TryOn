"""Enhanced Streamlit AR Photo Studio with non-blocking real-time webcam try-on."""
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
    page_title='Sturdy Octo Disco | AR Eyewear Studio',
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

CUSTOM_CSS = """
<style>
.block-container {
    padding-top: 1.25rem;
    padding-bottom: 2rem;
    max-width: 1400px;
}
.studio-hero {
    background: linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #0F172A 100%);
    border: 1px solid rgba(56, 189, 248, 0.25);
    border-radius: 16px;
    padding: 1.1rem 1.4rem;
    margin-bottom: 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    box-shadow: 0 10px 30px rgba(2, 6, 23, 0.35);
}
.studio-hero-left {
    display: flex;
    flex-direction: column;
    gap: 0.28rem;
}
.studio-kicker {
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #38BDF8;
}
.studio-title {
    font-size: 1.65rem;
    font-weight: 800;
    color: #F8FAFC;
    line-height: 1.15;
    margin: 0;
}
.studio-sub {
    font-size: 0.88rem;
    color: #94A3B8;
    margin: 0;
}
.studio-badges {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
}
.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.38rem 0.8rem;
    border-radius: 999px;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    border: 1px solid rgba(148, 163, 184, 0.28);
    background: rgba(15, 23, 42, 0.85);
    color: #E2E8F0;
}
.status-pill.live {
    border-color: rgba(16, 185, 129, 0.55);
    background: rgba(6, 78, 59, 0.55);
    color: #6EE7B7;
}
.pulse-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #10B981;
    box-shadow: 0 0 8px #10B981;
}
.idle-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #64748B;
}
.hud-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
    background: #0F172A;
    border: 1px solid rgba(148, 163, 184, 0.2);
    border-radius: 12px;
    padding: 0.55rem 0.85rem;
    margin-bottom: 0.65rem;
}
.hud-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: #1E293B;
    border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 8px;
    padding: 0.25rem 0.6rem;
    font-size: 0.8rem;
    color: #CBD5E1;
}
.hud-chip strong {
    color: #F8FAFC;
    font-weight: 700;
}
.hud-chip.accent strong {
    color: #38BDF8;
}
.hud-chip.good strong {
    color: #34D399;
}
.standby-box {
    background: radial-gradient(circle at top, rgba(56, 189, 248, 0.12), rgba(15, 23, 42, 0.92) 65%);
    border: 1px dashed rgba(56, 189, 248, 0.38);
    border-radius: 16px;
    padding: 3.2rem 1.5rem;
    text-align: center;
    color: #CBD5E1;
}
.standby-box h3 {
    margin: 0.4rem 0 0.35rem 0;
    color: #F8FAFC;
    font-size: 1.25rem;
}
.standby-box p {
    margin: 0 auto;
    max-width: 480px;
    font-size: 0.92rem;
    color: #94A3B8;
}
.section-label {
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #94A3B8;
    margin: 0.25rem 0 0.45rem 0;
}
.style-card-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 0.25rem;
    margin-bottom: 0.35rem;
}
.style-name {
    font-weight: 700;
    font-size: 0.92rem;
}
.style-tag {
    font-size: 0.74rem;
    color: #94A3B8;
}
</style>
"""
st.markdown(CUSTOM_CSS, unsafe_allow_html=True)


class CameraStream:
    """Thread-safe background webcam reader that never blocks the Streamlit UI."""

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
                    self._error = (
                        f'Could not open camera {index}. Close other apps using the webcam, '
                        'try another Camera index, or switch to Upload Photo / Camera Snapshot.'
                    )
                    self._running = False
                    self._opening = False
                return

            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            with self._lock:
                self._cap = cap
                self._opening = False

            failures = 0
            while True:
                with self._lock:
                    if not self._running:
                        break
                ok, frame = cap.read()
                if ok and frame is not None:
                    failures = 0
                    with self._lock:
                        self._frame = frame
                        self._seq += 1
                else:
                    failures += 1
                    if failures > 40:
                        with self._lock:
                            self._error = 'Webcam stopped delivering frames.'
                            self._running = False
                        break
                    time.sleep(0.02)
        except Exception as exc:
            with self._lock:
                self._error = f'Camera error: {exc}'
                self._running = False
                self._opening = False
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
        thread = None
        with self._lock:
            self._running = False
            self._opening = False
            thread = self._thread
            self._thread = None
        if thread is not None and thread.is_alive():
            thread.join(timeout=1.0)

    def __del__(self):
        self.stop()


@st.cache_resource
def _get_camera_stream():
    stream = CameraStream()
    atexit.register(stream.stop)
    return stream


@st.cache_data
def _style_preview_card(style):
    """Render a crisp studio swatch showing the procedural sunglasses style."""
    meta = STYLE_META[style]
    w, h = 240, 108
    top = np.array(meta['bg_top'], dtype=np.float32)
    bot = np.array(meta['bg_bot'], dtype=np.float32)
    t = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None, None]
    bg = np.broadcast_to(top * (1.0 - t) + bot * t, (h, w, 3)).copy()

    # Subtle radial spotlight behind the frames.
    yy, xx = np.mgrid[0:h, 0:w]
    dist = ((xx - w * 0.5) / (w * 0.45)) ** 2 + ((yy - h * 0.52) / (h * 0.45)) ** 2
    glow = np.exp(-dist * 1.8)[:, :, None] * 26.0
    bg = np.clip(bg + glow, 0, 255).astype(np.uint8)

    overlay = make_style(style)
    ov_small = cv2.resize(overlay, (198, 88), interpolation=cv2.INTER_AREA)
    x0, y0 = (w - 198) // 2, (h - 88) // 2
    alpha = ov_small[:, :, 3:4].astype(np.float32) / 255.0
    roi = bg[y0:y0 + 88, x0:x0 + 198].astype(np.float32)
    blended = roi * (1.0 - alpha) + ov_small[:, :, :3].astype(np.float32) * alpha
    bg[y0:y0 + 88, x0:x0 + 198] = np.clip(blended, 0, 255).astype(np.uint8)
    return bg


def _init_state():
    defaults = {
        'style': STYLES[0],
        'studio_mode': 'Live Studio',
        'live_active': False,
        'snapshots': [],
        'last_live_frame': None,
        'last_live_info': None,
        'last_frame_sig': None,
        'last_display_bgr': None,
        'live_fps': 0.0,
        'live_prev_t': None,
    }
    for key, val in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = val
    if 'tracker' not in st.session_state:
        st.session_state.tracker = SunglassesTracker(smoothing=0.45, hold_frames=4, detect_width=480)


def _hud_html(style, info, fps=None):
    faces = info['faces']
    aligned = info['eye_aligned']
    estimated = info['estimated']
    fps_chip = f"<span class='hud-chip accent'>FPS <strong>{fps:.1f}</strong></span>" if fps is not None else ''
    return (
        "<div class='hud-bar'>"
        f"<span class='hud-chip accent'>Style <strong>{style}</strong></span>"
        f"<span class='hud-chip'>Faces <strong>{faces}</strong></span>"
        f"<span class='hud-chip good'>Eye-Locked <strong>{aligned}</strong></span>"
        f"<span class='hud-chip'>Estimated <strong>{estimated}</strong></span>"
        f"{fps_chip}"
        "</div>"
    )


def _save_snapshot(bgr_image, style, info):
    ok, encoded = cv2.imencode('.png', bgr_image)
    if not ok:
        return
    stamp = datetime.now().strftime('%H:%M:%S')
    thumb = cv2.resize(bgr_image, (320, max(1, round(320 * bgr_image.shape[0] / bgr_image.shape[1]))), interpolation=cv2.INTER_AREA)
    entry = {
        'time': stamp,
        'style': style,
        'faces': info['faces'],
        'png': encoded.tobytes(),
        'thumb': thumb,
    }
    st.session_state.snapshots = [entry] + st.session_state.snapshots[:5]


_init_state()
camera_stream = _get_camera_stream()

with st.sidebar:
    st.markdown('### Fit & Optics')
    size = st.slider('Frame scale', 0.50, 1.50, 1.00, 0.05, format='%.2fx')
    opacity = st.slider('Lens tint opacity', 0.00, 1.00, 0.95, 0.05)
    smoothing = st.slider(
        'Tracking stability',
        0.15,
        0.85,
        0.45,
        0.05,
        help='Lower = smoother / less jitter; higher = faster head-turn response.',
    )

    st.divider()
    st.markdown('### Viewport Overlays')
    show_guides = st.toggle('Face & eye tracking guides', value=False)
    side_by_side = st.toggle('Side-by-side original', value=False)

    st.divider()
    st.markdown('### Camera Hardware')
    mirror = st.toggle('Mirror selfie view', value=True)
    camera_index = st.selectbox('Camera device index', [0, 1, 2], index=0)

    st.divider()
    st.caption('Processed 100% locally via OpenCV Haar cascades & affine alpha compositing.')

is_live_running = st.session_state.studio_mode == 'Live Studio' and st.session_state.live_active
status_class = 'live' if is_live_running else ''
dot_class = 'pulse-dot' if is_live_running else 'idle-dot'
status_text = 'LIVE STREAM' if is_live_running else 'STANDBY'

st.markdown(
    f"""
    <div class="studio-hero">
        <div class="studio-hero-left">
            <span class="studio-kicker">AR Vision Studio &bull; Local OpenCV Pipeline</span>
            <h1 class="studio-title">🕶️ Sturdy Octo Disco</h1>
            <p class="studio-sub">Real-time virtual sunglasses try-on with eye-locked alignment &amp; temporal stabilization</p>
        </div>
        <div class="studio-badges">
            <span class="status-pill {status_class}"><span class="{dot_class}"></span>{status_text}</span>
            <span class="status-pill">Active: {st.session_state.style}</span>
        </div>
    </div>
    """,
    unsafe_allow_html=True,
)

picked_mode = st.segmented_control(
    'Studio Mode',
    options=list(MODES.keys()),
    default=st.session_state.studio_mode,
    required=True,
    width='stretch',
    label_visibility='collapsed',
    key='mode_selector',
)
if picked_mode is not None:
    st.session_state.studio_mode = picked_mode
mode = st.session_state.studio_mode

st.markdown("<div class='section-label'>Eyewear Collection</div>", unsafe_allow_html=True)
style_cols = st.columns(4)
for col, name in zip(style_cols, STYLES):
    selected = st.session_state.style == name
    with col:
        with st.container(border=True):
            st.image(_style_preview_card(name), channels='BGR', width='stretch')
            st.markdown(
                f"<div class='style-card-meta'>"
                f"<span class='style-name'>{name}</span>"
                f"<span class='style-tag'>{STYLE_META[name]['tag']}</span>"
                f"</div>",
                unsafe_allow_html=True,
            )
            if st.button(
                '✓ Selected' if selected else f'Try {name}',
                key=f'pick_{name}',
                type='primary' if selected else 'secondary',
                width='stretch',
            ):
                st.session_state.style = name
                st.rerun()

style = st.session_state.style

if mode != 'Live Studio' or not st.session_state.live_active:
    camera_stream.stop()


@st.fragment(run_every=0.05)
def _live_viewport():
    if st.session_state.studio_mode != 'Live Studio' or not st.session_state.live_active:
        return

    running, frame, seq, err, opening = camera_stream.read()
    if err:
        st.error(err)
        return
    if opening or frame is None:
        st.markdown(
            "<div class='standby-box'>"
            "<h3>Starting camera feed...</h3>"
            "<p>Connecting to your local webcam device. Controls remain active while the feed warms up.</p>"
            "</div>",
            unsafe_allow_html=True,
        )
        return

    sig = (seq, style, size, opacity, smoothing, show_guides, side_by_side, mirror)
    if sig != st.session_state.last_frame_sig or st.session_state.last_display_bgr is None:
        proc_frame = cv2.flip(frame, 1) if mirror else frame
        tracker = st.session_state.tracker
        tracker.smoothing = smoothing
        result, info = tracker.process(
            proc_frame, style=style, size=size, opacity=opacity, show_guides=show_guides
        )
        display = np.ascontiguousarray(np.hstack((proc_frame, result)) if side_by_side else result)

        now = time.perf_counter()
        prev_t = st.session_state.live_prev_t
        if prev_t is not None:
            dt = max(1e-4, now - prev_t)
            inst_fps = 1.0 / dt
            st.session_state.live_fps = (
                inst_fps if st.session_state.live_fps == 0.0 else 0.8 * st.session_state.live_fps + 0.2 * inst_fps
            )
        st.session_state.live_prev_t = now
        st.session_state.last_frame_sig = sig
        st.session_state.last_live_frame = result
        st.session_state.last_live_info = info
        st.session_state.last_display_bgr = display

    info = st.session_state.last_live_info or {'faces': 0, 'eye_aligned': 0, 'estimated': 0}
    st.markdown(_hud_html(style, info, fps=st.session_state.live_fps), unsafe_allow_html=True)
    st.image(st.session_state.last_display_bgr, channels='BGR', output_format='JPEG', width='stretch')
    if info['faces'] == 0:
        st.caption('Tip: Face the camera in even lighting so Haar cascades can lock onto your eyes.')


def _render_static_result(image, style, size, opacity, show_guides, side_by_side, orig_caption, download_label):
    result, info = apply_sunglasses(image, style, size, opacity, show_guides=show_guides)
    st.markdown(_hud_html(style, info), unsafe_allow_html=True)
    if not info['faces']:
        st.warning('No frontal face detected. Try a clearer, well-lit photo.')
    if side_by_side:
        c_orig, c_out = st.columns(2)
        c_orig.image(image, channels='BGR', caption=orig_caption, width='stretch')
        c_out.image(result, channels='BGR', caption=f'{style} sunglasses', width='stretch')
    else:
        st.image(result, channels='BGR', caption=f'{style} sunglasses', width='stretch')
    ok, encoded = cv2.imencode('.png', result)
    if ok:
        st.download_button(
            download_label,
            data=encoded.tobytes(),
            file_name=f'sturdy-octo-disco-{style.lower()}.png',
            mime='image/png',
        )


if mode == 'Live Studio':
    ctrl1, ctrl2, ctrl3 = st.columns([1.4, 1.4, 3.2])
    with ctrl1:
        if not st.session_state.live_active:
            if st.button('▶ Start Live Camera', type='primary', width='stretch'):
                st.session_state.tracker.reset()
                st.session_state.last_frame_sig = None
                st.session_state.live_fps = 0.0
                st.session_state.live_prev_t = None
                st.session_state.live_active = True
                camera_stream.start(camera_index)
                st.rerun()
        else:
            if st.button('⏹ Stop Camera', type='secondary', width='stretch'):
                st.session_state.live_active = False
                camera_stream.stop()
                st.rerun()
    with ctrl2:
        snap_disabled = not st.session_state.live_active or st.session_state.last_live_frame is None
        if st.button('📸 Capture Snapshot', disabled=snap_disabled, width='stretch'):
            _save_snapshot(
                st.session_state.last_live_frame,
                style,
                st.session_state.last_live_info or {'faces': 0},
            )
            st.toast(f'Captured {style} snapshot!')

    if st.session_state.live_active:
        camera_stream.start(camera_index)
        _live_viewport()
    else:
        last_frame = st.session_state.last_live_frame
        if last_frame is not None:
            info = st.session_state.last_live_info or {'faces': 0, 'eye_aligned': 0, 'estimated': 0}
            st.markdown(_hud_html(style, info), unsafe_allow_html=True)
            st.image(last_frame, channels='BGR', width='stretch')
            ok, encoded = cv2.imencode('.png', last_frame)
            if ok:
                st.download_button(
                    '⬇ Download Paused Frame (PNG)',
                    data=encoded.tobytes(),
                    file_name='sturdy-octo-disco-live.png',
                    mime='image/png',
                )
        else:
            st.markdown(
                """
                <div class="standby-box">
                    <h3>🎥 Ready for Real-Time AR Try-On</h3>
                    <p>Click <strong>Start Live Camera</strong> above to launch the live webcam stream.
                    Switch eyewear styles, frame scale, or lens opacity at any time without stopping the camera.</p>
                </div>
                """,
                unsafe_allow_html=True,
            )

elif mode == 'Upload Photo':
    photo = st.file_uploader('Drop a portrait image (JPG, JPEG, PNG — max 10 MB)', type=['jpg', 'jpeg', 'png'])
    if photo is None:
        st.markdown(
            "<div class='standby-box'>"
            "<h3>🖼️ Portrait Photo Studio</h3>"
            "<p>Upload a front-facing photo above to test all four sunglasses styles, adjust fit &amp; tint, and export a PNG.</p>"
            "</div>",
            unsafe_allow_html=True,
        )
    else:
        if photo.size > 10 * 1024 * 1024:
            st.error('Choose a photo under 10 MB.')
            st.stop()
        raw = np.frombuffer(photo.getvalue(), dtype=np.uint8)
        image = cv2.imdecode(raw, cv2.IMREAD_COLOR)
        if image is None:
            st.error('The file could not be decoded as an image.')
            st.stop()
        if max(image.shape[:2]) > 1600:
            scale = 1600 / max(image.shape[:2])
            image = cv2.resize(
                image,
                (max(1, round(image.shape[1] * scale)), max(1, round(image.shape[0] * scale))),
                interpolation=cv2.INTER_AREA,
            )
            st.caption('Large photo resized to a maximum side of 1600 pixels for processing.')
        _render_static_result(
            image, style, size, opacity, show_guides, side_by_side,
            orig_caption='Original portrait', download_label='⬇ Download Transformed Portrait (PNG)',
        )

else:
    photo = st.camera_input('Take a snapshot with your browser camera')
    if photo is None:
        st.info('Allow camera access and click the shutter button to capture a snapshot.')
    else:
        raw = np.frombuffer(photo.getvalue(), dtype=np.uint8)
        image = cv2.imdecode(raw, cv2.IMREAD_COLOR)
        if image is None:
            st.error('Could not decode captured snapshot.')
            st.stop()
        _render_static_result(
            image, style, size, opacity, show_guides, True,
            orig_caption='Original snapshot', download_label='⬇ Download Snapshot (PNG)',
        )

if st.session_state.snapshots:
    st.divider()
    g_head, g_clear = st.columns([4, 1])
    g_head.markdown("<div class='section-label'>Captured Snapshots</div>", unsafe_allow_html=True)
    if g_clear.button('Clear Gallery', width='stretch'):
        st.session_state.snapshots = []
        st.rerun()
    snap_cols = st.columns(min(3, len(st.session_state.snapshots)))
    for idx, item in enumerate(st.session_state.snapshots):
        with snap_cols[idx % len(snap_cols)]:
            with st.container(border=True):
                st.image(item['thumb'], channels='BGR', width='stretch')
                st.caption(f"{item['style']} • {item['time']} • Faces: {item['faces']}")
                st.download_button(
                    'Download PNG',
                    data=item['png'],
                    file_name=f"snapshot-{item['style'].lower()}-{idx + 1}.png",
                    mime='image/png',
                    key=f"dl_snap_{idx}_{item['time']}",
                    width='stretch',
                )
