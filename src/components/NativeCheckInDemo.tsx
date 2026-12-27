import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react';
import { PHOTO_ANGLE_SPECS } from '../data/domainModules';

interface CapturedEvidence {
  id: string;
  angleCode: string;
  angleLabel: string;
  captureSource: 'LIVE_CAMERA_STREAM';
  sha256Hex: string;
  byteSize: number;
  clientCapturedAt: string;
  gps: { lat: number; lng: number; accuracyM: number } | null;
  luminanceScore: number;
  previewUrl: string;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function estimateLuminance(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  const sampleW = Math.min(160, w);
  const sampleH = Math.min(120, h);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 16) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    count++;
  }
  return count > 0 ? Math.round((sum / count / 255) * 100) : 50;
}

export function NativeCheckInDemo() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [selectedAngleIdx, setSelectedAngleIdx] = useState(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [captures, setCaptures] = useState<CapturedEvidence[]>([]);
  const [hoursMeter, setHoursMeter] = useState('1248.5');
  const [fuelLevel, setFuelLevel] = useState('75');

  const currentAngle = PHOTO_ANGLE_SPECS[selectedAngleIdx];

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      captures.forEach((c) => URL.revokeObjectURL(c.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('API caméra indisponible dans ce navigateur.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        'Caméra refusée ou absente. Utilisez « Simuler un cliché scellé » pour tester le calcul SHA-256 sans webcam.',
      );
    }
  };

  const getGpsSnapshot = () =>
    new Promise<CapturedEvidence['gps']>((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
            accuracyM: Math.round(pos.coords.accuracy),
          }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 4000 },
      );
    });

  const sealFromCanvas = async (canvas: HTMLCanvasElement, luminanceScore: number) => {
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Échec d’encodage JPEG'))),
        'image/jpeg',
        0.88,
      ),
    );
    const buffer = await blob.arrayBuffer();
    const sha256Hex = await computeSha256Hex(buffer);
    const gps = await getGpsSnapshot();
    const previewUrl = URL.createObjectURL(blob);

    const artifact: CapturedEvidence = {
      id: `${currentAngle.id}-${Date.now()}`,
      angleCode: currentAngle.id,
      angleLabel: currentAngle.angle,
      captureSource: 'LIVE_CAMERA_STREAM',
      sha256Hex,
      byteSize: blob.size,
      clientCapturedAt: new Date().toISOString(),
      gps,
      luminanceScore,
      previewUrl,
    };

    setCaptures((prev) => [artifact, ...prev.filter((p) => p.angleCode !== currentAngle.id)]);
    if (selectedAngleIdx < PHOTO_ANGLE_SPECS.length - 1) {
      setSelectedAngleIdx(selectedAngleIdx + 1);
    }
  };

  const handleLiveCapture = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const lum = estimateLuminance(ctx, canvas.width, canvas.height);
      await sealFromCanvas(canvas, lum);
    } finally {
      setBusy(false);
    }
  };

  // Permet de démontrer le scellement SHA-256 réel côté client si aucune webcam n'est disponible
  const handleSimulatedFrame = async () => {
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 800, 600);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, 704, 504);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(`CHECK-IN SIMULE ${currentAngle.id}`, 84, 120);
      ctx.font = '20px sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(currentAngle.angle, 84, 165);
      ctx.fillText(`Horametre: ${hoursMeter} h  |  Carburant: ${fuelLevel}%`, 84, 210);
      ctx.fillText(new Date().toISOString(), 84, 255);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px monospace';
      ctx.fillText('SOURCE: LIVE_CAMERA_STREAM (DEMO SANS WEBCAM)', 84, 510);
      await sealFromCanvas(canvas, 68);
    } finally {
      setBusy(false);
    }
  };

  const removeCapture = (id: string) => {
    setCaptures((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((c) => c.id !== id);
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Capture console */}
        <section className="xl:col-span-7 rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Capture terrain — caméra native uniquement
              </h3>
              <p className="text-xs text-slate-500">
                Aucun sélecteur de fichier ni import galerie dans le DOM. Empreinte SHA-256 calculée via Web Crypto API avant envoi.
              </p>
            </div>
            <span className="font-mono text-xs font-medium text-slate-700 tabular-nums">
              {captures.length} / {PHOTO_ANGLE_SPECS.length} angles scellés
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {PHOTO_ANGLE_SPECS.map((angle, idx) => {
              const done = captures.some((c) => c.angleCode === angle.id);
              const active = idx === selectedAngleIdx;
              return (
                <button
                  key={angle.id}
                  type="button"
                  onClick={() => setSelectedAngleIdx(idx)}
                  className={`rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : done
                        ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900 hover:border-emerald-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span>{angle.id}</span>
                    {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                  </div>
                  <div className="mt-1 truncate font-medium">{angle.angle}</div>
                </button>
              );
            })}
          </div>

          <div className="relative overflow-hidden rounded-lg bg-slate-950 aspect-[16/10] flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && (
              <div className="px-6 text-center text-slate-300 space-y-2">
                <Camera className="mx-auto h-8 w-8 text-slate-500" />
                <p className="text-sm font-medium text-white">Flux caméra inactif</p>
                <p className="text-xs text-slate-400">
                  Angle sélectionné : {currentAngle.id} · {currentAngle.angle}
                </p>
              </div>
            )}
            {cameraActive && (
              <div className="pointer-events-none absolute inset-6 rounded border border-dashed border-amber-400/80" />
            )}
          </div>

          {cameraError && (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {cameraError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Compteur horaire (h)</span>
              <input
                type="number"
                step="0.1"
                value={hoursMeter}
                onChange={(e) => setHoursMeter(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-amber-700 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Niveau carburant (%)</span>
              <select
                value={fuelLevel}
                onChange={(e) => setFuelLevel(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-amber-700 focus:outline-none"
              >
                <option value="25">25%</option>
                <option value="50">50%</option>
                <option value="75">75%</option>
                <option value="100">100%</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Camera className="h-4 w-4" />
                Activer la caméra native
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLiveCapture}
                  className="inline-flex items-center gap-2 rounded-md bg-amber-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {busy ? 'Scellement…' : `Capturer & sceller ${currentAngle.id}`}
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Couper le flux
                </button>
              </>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleSimulatedFrame}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Générer cliché démo (SHA-256 réel)
            </button>
          </div>
        </section>

        {/* Sealed evidence list */}
        <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              Enveloppes scellées prêtes pour l’API
            </h3>
            <p className="text-xs text-slate-500">
              Payload envoyé vers <span className="font-mono">POST /api/evidence/presign</span> avant upload S3 AES-256.
            </p>
          </div>

          {captures.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-xs text-slate-500">
              Aucun cliché capturé pour l’instant. Activez la caméra ou générez un cliché de démonstration pour inspecter le hash SHA-256 et l’horodatage.
            </div>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {captures.map((c) => (
                <article
                  key={c.id}
                  className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={c.previewUrl}
                        alt={`Preuve ${c.angleCode}`}
                        className="h-12 w-16 rounded object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {c.angleCode} · {c.angleLabel}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {Math.round(c.byteSize / 1024)} Ko · Luminosité {c.luminanceScore}%
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCapture(c.id)}
                      className="text-slate-400 hover:text-red-700 p-1"
                      aria-label={`Supprimer ${c.angleCode}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1 font-mono text-[10px] text-slate-700 break-all">
                    <div>
                      <span className="text-slate-500">SHA-256: </span>
                      {c.sha256Hex}
                    </div>
                    <div>
                      <span className="text-slate-500">Source: </span>
                      {c.captureSource} · {c.clientCapturedAt}
                    </div>
                    <div>
                      <span className="text-slate-500">GPS: </span>
                      {c.gps
                        ? `${c.gps.lat}, ${c.gps.lng} (±${c.gps.accuracyM} m)`
                        : 'Non autorisé / indisponible'}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
