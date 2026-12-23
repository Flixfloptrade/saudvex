import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, Info, Refresh, Shield } from '../ui/Icon.jsx';

// Live liveness capture: opens the camera, watches for a single face in the
// frame and takes the shot automatically once the customer holds still. Nothing
// is uploaded from the device — the frame is drawn to a canvas and handed back
// as an image, so the step can only ever be completed with a live face.
//
// Face detection uses MediaPipe (already a project dependency) and is loaded
// lazily from a CDN. If it cannot load (offline, blocked CDN) the camera still
// works and the customer captures manually — detection is a guard, not a
// dependency.
const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

const TICK_MS = 250;
const STEADY_TICKS = 8; // ~2s of a steady single face before auto-capture

function stopStream(stream) {
  stream?.getTracks?.().forEach((t) => t.stop());
}

export default function LivenessCapture({ ar = false, value = null, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectorRef = useRef(null);
  const steadyRef = useRef(0);
  const captureRef = useRef(null);
  const cancelledRef = useRef(false);

  const [status, setStatus] = useState('starting'); // starting | live | captured | error
  const [errorCode, setErrorCode] = useState(''); // '' | 'blocked' | 'unavailable'
  const [detectorReady, setDetectorReady] = useState(false);
  const [faceOk, setFaceOk] = useState(false);
  const [hint, setHint] = useState('loading'); // loading | noface | multiple | hold | ready

  const copy = {
    starting: ar ? 'جارٍ تشغيل الكاميرا…' : 'Starting the camera…',
    loading: ar ? 'جارٍ تهيئة كشف الوجه…' : 'Preparing face detection…',
    noface: ar ? 'ضع وجهك داخل الإطار.' : 'Place your face inside the frame.',
    multiple: ar ? 'اجعل شخصاً واحداً فقط في الإطار.' : 'Keep only one person in the frame.',
    hold: ar ? 'ثبّت وجهك قليلاً…' : 'Hold still…',
    ready: ar ? 'تم — ثبّت للحظة…' : 'Got it — hold still…',
    capture: ar ? 'التقاط الصورة' : 'Take photo',
    retake: ar ? 'إعادة الالتقاط' : 'Retake',
    captured: ar ? 'تم التقاط صورتك الحية.' : 'Your live photo was captured.',
    blocked: ar ? 'تم رفض الوصول إلى الكاميرا. اسمح بالوصول ثم أعد المحاولة.' : 'Camera access was blocked. Allow it and try again.',
    unavailable: ar ? 'تعذّر تشغيل الكاميرا على هذا الجهاز.' : 'Could not start the camera on this device.',
    noDetect: ar ? 'كشف الوجه التلقائي غير متاح — يمكنك الالتقاط يدوياً.' : 'Automatic face detection is unavailable — capture manually.',
  };

  const startCamera = useCallback(async () => {
    setErrorCode('');
    setStatus('starting');
    steadyRef.current = 0;
    setFaceOk(false);
    setHint('loading');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      if (cancelledRef.current) {
        stopStream(stream);
        return;
      }
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play().catch(() => {});
      }
      setStatus('live');
    } catch (err) {
      if (cancelledRef.current) return;
      setStatus('error');
      setErrorCode(err?.name === 'NotAllowedError' ? 'blocked' : 'unavailable');
    }
  }, []);

  const capture = useCallback(() => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const maxW = 720;
    const scale = Math.min(1, maxW / v.videoWidth);
    const w = Math.round(v.videoWidth * scale);
    const h = Math.round(v.videoHeight * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    // Mirror the frame so the saved image matches the selfie preview.
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0, w, h);
    const url = canvas.toDataURL('image/jpeg', 0.86);
    stopStream(streamRef.current);
    streamRef.current = null;
    setStatus('captured');
    onCapture?.({ url, name: 'liveness.jpg' });
  }, [onCapture]);
  captureRef.current = capture;

  const retake = useCallback(() => {
    onCapture?.(null);
    startCamera();
  }, [onCapture, startCamera]);

  // Load the face detector once, best-effort.
  useEffect(() => {
    cancelledRef.current = false;
    let detector = null;
    (async () => {
      try {
        const mod = await import('@mediapipe/tasks-vision');
        const fileset = await mod.FilesetResolver.forVisionTasks(WASM_BASE);
        detector = await mod.FaceDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL },
          runningMode: 'VIDEO',
        });
        if (cancelledRef.current) {
          detector.close?.();
          return;
        }
        detectorRef.current = detector;
        setDetectorReady(true);
        setHint('noface');
      } catch {
        // Detection is optional — the camera on its own is still valid.
        if (!cancelledRef.current) {
          setHint((h) => (h === 'loading' ? 'noface' : h));
        }
      }
    })();
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  // Start the camera on mount; stop it on unmount.
  useEffect(() => {
    cancelledRef.current = false;
    startCamera();
    return () => {
      cancelledRef.current = true;
      stopStream(streamRef.current);
      streamRef.current = null;
      detectorRef.current?.close?.();
      detectorRef.current = null;
    };
  }, [startCamera]);

  // Watch each frame for a single steady face, then capture automatically.
  useEffect(() => {
    if (status !== 'live' || !detectorReady) return undefined;
    let alive = true;
    const tick = () => {
      const v = videoRef.current;
      const d = detectorRef.current;
      if (!alive || !v || !d || v.readyState < 2) return;
      let count = 0;
      try {
        const res = d.detectForVideo(v, performance.now());
        count = res?.detections?.length || 0;
      } catch {
        return; // transient frame error — try again next tick
      }
      if (count === 1) {
        steadyRef.current += 1;
        setFaceOk(true);
        setHint(steadyRef.current >= STEADY_TICKS ? 'ready' : 'hold');
        if (steadyRef.current >= STEADY_TICKS) captureRef.current?.();
      } else {
        steadyRef.current = 0;
        setFaceOk(false);
        setHint(count === 0 ? 'noface' : 'multiple');
      }
    };
    const id = setInterval(tick, TICK_MS);
    tick();
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [status, detectorReady]);

  const hintText =
    hint === 'hold'
      ? copy.hold
      : hint === 'ready'
        ? copy.ready
        : hint === 'multiple'
          ? copy.multiple
          : hint === 'loading'
            ? copy.loading
            : copy.noface;

  if (value) {
    return (
      <div className="liveness">
        <div className="liveness__shot">
          <img src={value} alt={ar ? 'صورة حية' : 'Live photo'} />
        </div>
        <div className="sv-notice sv-up" style={{ marginTop: 4 }}>
          <Check size={18} />
          <span>{copy.captured}</span>
        </div>
        {onCapture ? (
          <div className="sv-row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
            <button type="button" className="sv-btn sv-btn--outline" onClick={retake}>
              <Refresh size={16} /> {copy.retake}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="liveness">
      <div className={`liveness__stage${status === 'live' && faceOk ? ' is-ok' : ''}`}>
        <video ref={videoRef} className="liveness__video" autoPlay playsInline muted />
        {status === 'live' ? <span className="liveness__oval" aria-hidden="true" /> : null}

        {status === 'starting' ? <div className="liveness__overlay">{copy.starting}</div> : null}

        {status === 'error' ? (
          <div className="liveness__overlay liveness__overlay--error">
            <Shield size={22} />
            <span>{errorCode === 'blocked' ? copy.blocked : copy.unavailable}</span>
            <button type="button" className="sv-btn sv-btn--outline sv-btn--sm" onClick={startCamera}>
              <Refresh size={15} /> {copy.retake}
            </button>
          </div>
        ) : null}
      </div>

      {status === 'live' ? (
        <>
          <p className="liveness__hint">
            <span className={`liveness__dot${faceOk ? ' is-ok' : ''}`} aria-hidden="true" />
            {hintText}
          </p>
          <div className="sv-row" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="sv-btn sv-btn--primary"
              onClick={capture}
              disabled={detectorReady && !faceOk}
              title={detectorReady && !faceOk ? hintText : undefined}
            >
              <Camera size={16} /> {copy.capture}
            </button>
          </div>
        </>
      ) : null}

      {status === 'live' && !detectorReady ? (
        <p className="sv-hint" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Info size={14} /> {copy.noDetect}
        </p>
      ) : null}
    </div>
  );
}
