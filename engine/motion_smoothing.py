"""One Euro Filter temporal smoothing and controlled tracking lifecycle."""
from dataclasses import dataclass
from enum import Enum
import math
from typing import Dict, Optional


class TrackingLifecycle(str, Enum):
    INITIALIZING = 'INITIALIZING'
    SEARCHING = 'SEARCHING'
    DETECTED = 'DETECTED'
    ACTIVE = 'ACTIVE'
    TEMPORARILY_LOST = 'TEMPORARILY_LOST'
    REACQUIRING = 'REACQUIRING'
    DISCONNECTED = 'DISCONNECTED'


class OneEuroFilter:
    """Adaptive low-pass filter (Casiez et al., 2012) minimizing jitter and lag."""

    def __init__(self, min_cutoff: float = 1.2, beta: float = 0.03, d_cutoff: float = 1.0):
        self.min_cutoff = float(min_cutoff)
        self.beta = float(beta)
        self.d_cutoff = float(d_cutoff)
        self._x_prev: Optional[float] = None
        self._dx_prev: float = 0.0
        self._t_prev: Optional[float] = None

    @staticmethod
    def _alpha(cutoff: float, dt: float) -> float:
        tau = 1.0 / (2.0 * math.pi * max(1e-4, cutoff))
        return 1.0 / (1.0 + tau / max(1e-4, dt))

    def reset(self) -> None:
        self._x_prev = None
        self._dx_prev = 0.0
        self._t_prev = None

    def filter(self, value: float, timestamp_sec: float) -> float:
        if self._x_prev is None or self._t_prev is None:
            self._x_prev = float(value)
            self._dx_prev = 0.0
            self._t_prev = float(timestamp_sec)
            return float(value)

        dt = max(1e-4, float(timestamp_sec) - self._t_prev)
        self._t_prev = float(timestamp_sec)

        dx = (float(value) - self._x_prev) / dt
        alpha_d = self._alpha(self.d_cutoff, dt)
        dx_hat = alpha_d * dx + (1.0 - alpha_d) * self._dx_prev
        self._dx_prev = dx_hat

        cutoff = self.min_cutoff + self.beta * abs(dx_hat)
        alpha = self._alpha(cutoff, dt)
        x_hat = alpha * float(value) + (1.0 - alpha) * self._x_prev
        self._x_prev = x_hat
        return x_hat


@dataclass
class StabilizedSample:
    center_x: float
    center_y: float
    interocular_px: float
    roll_deg: float
    pitch_deg: float
    yaw_deg: float


class PoseAndFitStabilizer:
    """Applies independent One Euro filters across eyewear alignment & head pose DOFs."""

    def __init__(self, min_cutoff: float = 1.4, beta: float = 0.035):
        self._filters: Dict[str, OneEuroFilter] = {
            'center_x': OneEuroFilter(min_cutoff, beta),
            'center_y': OneEuroFilter(min_cutoff, beta),
            'interocular_px': OneEuroFilter(min_cutoff, beta * 0.6),
            'roll_deg': OneEuroFilter(min_cutoff * 1.1, beta * 0.8),
            'pitch_deg': OneEuroFilter(min_cutoff, beta * 0.5),
            'yaw_deg': OneEuroFilter(min_cutoff, beta * 0.5),
        }

    def reset(self) -> None:
        for flt in self._filters.values():
            flt.reset()

    def update(self, sample: StabilizedSample, timestamp_sec: float) -> StabilizedSample:
        return StabilizedSample(
            center_x=self._filters['center_x'].filter(sample.center_x, timestamp_sec),
            center_y=self._filters['center_y'].filter(sample.center_y, timestamp_sec),
            interocular_px=self._filters['interocular_px'].filter(sample.interocular_px, timestamp_sec),
            roll_deg=self._filters['roll_deg'].filter(sample.roll_deg, timestamp_sec),
            pitch_deg=self._filters['pitch_deg'].filter(sample.pitch_deg, timestamp_sec),
            yaw_deg=self._filters['yaw_deg'].filter(sample.yaw_deg, timestamp_sec),
        )


class TrackingStateMachine:
    """Controls tracking visibility so overlays fade cleanly rather than freezing on loss."""

    def __init__(self, max_grace_frames: int = 6):
        self.max_grace_frames = max_grace_frames
        self.state = TrackingLifecycle.INITIALIZING
        self._missed = 0
        self._active_streak = 0

    def set_ready(self) -> None:
        self.state = TrackingLifecycle.SEARCHING
        self._missed = 0
        self._active_streak = 0

    def set_disconnected(self) -> None:
        self.state = TrackingLifecycle.DISCONNECTED
        self._missed = 0
        self._active_streak = 0

    def step(self, face_detected: bool) -> Tuple[TrackingLifecycle, float]:
        """Advance lifecycle and return (state, visibility_alpha in [0..1])."""
        if face_detected:
            self._missed = 0
            self._active_streak += 1
            if self.state in (TrackingLifecycle.TEMPORARILY_LOST, TrackingLifecycle.REACQUIRING):
                self.state = TrackingLifecycle.REACQUIRING if self._active_streak < 2 else TrackingLifecycle.ACTIVE
            elif self._active_streak >= 2:
                self.state = TrackingLifecycle.ACTIVE
            else:
                self.state = TrackingLifecycle.DETECTED
            return self.state, 1.0

        self._active_streak = 0
        self._missed += 1
        if self.state in (TrackingLifecycle.ACTIVE, TrackingLifecycle.DETECTED, TrackingLifecycle.REACQUIRING, TrackingLifecycle.TEMPORARILY_LOST):
            if self._missed <= self.max_grace_frames:
                self.state = TrackingLifecycle.TEMPORARILY_LOST
                fade = max(0.0, 1.0 - (self._missed / (self.max_grace_frames + 1)))
                return self.state, fade
        self.state = TrackingLifecycle.SEARCHING
        return self.state, 0.0
