import { useEffect, useState } from 'react';
import { Activity, RefreshCw, Server } from 'lucide-react';
import { checkBackendStatus, type BackendHealthStatus } from '../services/apiClient';
import { useStudioStore } from '../stores/studioStore';

export function MonitorScreen() {
  const { telemetry } = useStudioStore();
  const [backend, setBackend] = useState<BackendHealthStatus>({ online: false });
  const [checking, setChecking] = useState(false);

  const probe = async () => {
    setChecking(true);
    setBackend(await checkBackendStatus());
    setChecking(false);
  };

  useEffect(() => {
    void probe();
  }, []);

  return (
    <div className="space-y-5">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className="text-xl font-extrabold">Performance &amp; Tracking Monitor</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Live measured runtime telemetry from MediaPipe Face Landmarker, canvas/WebGL rendering, and optional backend API.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void probe()}
          className="elevated-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
          Check Backend
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Display FPS', value: telemetry.displayFps > 0 ? telemetry.displayFps.toFixed(1) : '—' },
          { label: 'Tracking FPS', value: telemetry.trackingFps > 0 ? telemetry.trackingFps.toFixed(1) : '—' },
          { label: 'Inference Latency', value: telemetry.inferenceMs > 0 ? `${telemetry.inferenceMs.toFixed(1)} ms` : '—' },
          { label: 'Render Latency', value: telemetry.renderMs > 0 ? `${telemetry.renderMs.toFixed(1)} ms` : '—' },
          { label: 'Total Frame Time', value: telemetry.totalLatencyMs > 0 ? `${telemetry.totalLatencyMs.toFixed(1)} ms` : '—' },
          { label: 'Camera Resolution', value: telemetry.cameraResolution },
          { label: 'Render Mode', value: telemetry.renderMode.toUpperCase() },
          { label: 'Tracking Lifecycle', value: telemetry.lifecycle },
        ].map((metric) => (
          <div key={metric.label} className="surface-card rounded-2xl p-4">
            <div className="text-xs text-[var(--text-secondary)]">{metric.label}</div>
            <div className="mt-1 text-xl font-extrabold text-cyan-400">{metric.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card space-y-3 rounded-2xl p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Activity className="h-4 w-4 text-violet-400" /> Tracking &amp; Head Pose Telemetry
          </h2>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="elevated-card rounded-xl p-3">
              <div className="text-[var(--text-secondary)]">Faces Detected</div>
              <div className="mt-1 font-bold">{telemetry.faceCount}</div>
            </div>
            <div className="elevated-card rounded-xl p-3">
              <div className="text-[var(--text-secondary)]">Landmark Stability</div>
              <div className="mt-1 font-bold">{(telemetry.landmarkStability * 100).toFixed(0)}%</div>
            </div>
            <div className="elevated-card rounded-xl p-3">
              <div className="text-[var(--text-secondary)]">Yaw / Pitch / Roll</div>
              <div className="mt-1 font-bold">
                {telemetry.pose
                  ? `${telemetry.pose.yawDeg.toFixed(1)}° / ${telemetry.pose.pitchDeg.toFixed(1)}° / ${telemetry.pose.rollDeg.toFixed(1)}°`
                  : 'Waiting for camera'}
              </div>
            </div>
            <div className="elevated-card rounded-xl p-3">
              <div className="text-[var(--text-secondary)]">Engine Detail</div>
              <div className="mt-1 font-bold">{telemetry.confidenceLabel}</div>
            </div>
          </div>
        </div>

        <div className="surface-card space-y-3 rounded-2xl p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Server className="h-4 w-4 text-emerald-400" /> FastAPI Optional Backend Status
          </h2>
          <div className="elevated-card space-y-2 rounded-xl p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Connection Status</span>
              <span className={`font-bold ${backend.online ? 'text-emerald-400' : 'text-amber-400'}`}>
                {backend.online ? 'Connected (127.0.0.1:8000)' : 'Offline (Browser-only mode active)'}
              </span>
            </div>
            {backend.online && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">API Version</span>
                  <span className="font-semibold">{backend.version}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">OpenCV / MediaPipe Python</span>
                  <span className="font-semibold">
                    {backend.opencvVersion} / {backend.mediapipeAvailable ? 'Installed' : 'Fallback Haar'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Server Catalog Items</span>
                  <span className="font-semibold">{backend.catalogCount}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
