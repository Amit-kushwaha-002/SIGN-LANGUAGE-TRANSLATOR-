import { useCallback, useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { HandPayload } from '../types';

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export type CameraStatus =
  | 'idle'
  | 'initializing'
  | 'active'
  | 'permission_denied'
  | 'no_device'
  | 'error';

interface UseHandLandmarkerOptions {
  onHandsFrame?: (hands: HandPayload[]) => void;
  targetFps?: number;
}

export function useHandLandmarker({
  onHandsFrame,
  targetFps = 20,
}: UseHandLandmarkerOptions = {}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastProcessTsRef = useRef<number>(0);
  const fpsCounterRef = useRef<{ frames: number; lastTs: number }>({
    frames: 0,
    lastTs: performance.now(),
  });
  const onHandsFrameRef = useRef(onHandsFrame);
  onHandsFrameRef.current = onHandsFrame;

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [detectedHands, setDetectedHands] = useState<HandPayload[]>([]);
  const [fps, setFps] = useState<number>(0);
  const [modelReady, setModelReady] = useState<boolean>(false);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const cams = list.filter((d) => d.kind === 'videoinput');
      setDevices(cams);
      if (cams.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(cams[0].deviceId);
      }
    } catch {
      // Ignore before permission
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    void refreshDevices();
  }, [refreshDevices]);

  const ensureLandmarker = useCallback(async (): Promise<HandLandmarker> => {
    if (landmarkerRef.current) return landmarkerRef.current;

    const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
    let instance: HandLandmarker;
    try {
      instance = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    } catch {
      instance = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task',
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    }
    landmarkerRef.current = instance;
    setModelReady(true);
    return instance;
  }, []);

  const drawOverlay = useCallback((hands: HandPayload[]) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    if (video.videoWidth > 0 && video.videoHeight > 0) {
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const hand of hands) {
      const color = hand.handedness === 'Left' ? '#60A5FA' : '#2563EB';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;

      for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
        const a = hand.landmarks[startIdx];
        const b = hand.landmarks[endIdx];
        if (!a || !b) continue;
        ctx.beginPath();
        ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
        ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
        ctx.stroke();
      }

      for (let idx = 0; idx < hand.landmarks.length; idx += 1) {
        const pt = hand.landmarks[idx];
        ctx.fillStyle = idx === 0 ? '#16A34A' : '#FFFFFF';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pt.x * canvas.width, pt.y * canvas.height, idx === 0 ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setDetectedHands([]);
    setFps(0);
    setCameraStatus('idle');
  }, []);

  const startCamera = useCallback(
    async (deviceIdOverride?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('error');
        setErrorMessage('Camera API (MediaDevices) is unavailable in this browser.');
        return;
      }

      stopCamera();
      setCameraStatus('initializing');
      setErrorMessage(null);

      try {
        const targetId = deviceIdOverride ?? selectedDeviceId;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: targetId
            ? { deviceId: { exact: targetId }, width: { ideal: 960 }, height: { ideal: 540 } }
            : { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 } },
          audio: false,
        });

        streamRef.current = stream;
        await refreshDevices();

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const landmarker = await ensureLandmarker();
        setCameraStatus('active');

        const minFrameIntervalMs = 1000 / Math.max(1, targetFps);

        const processLoop = () => {
          const video = videoRef.current;
          if (!video || !streamRef.current) return;

          const now = performance.now();
          if (video.readyState >= 2 && now - lastProcessTsRef.current >= minFrameIntervalMs) {
            lastProcessTsRef.current = now;
            const res = landmarker.detectForVideo(video, now);
            const mappedHands: HandPayload[] = (res.landmarks ?? []).map((lms, idx) => {
              const rawCat = res.handedness?.[idx]?.[0]?.categoryName ?? 'Right';
              const handedness: 'Left' | 'Right' = rawCat.toLowerCase().startsWith('l')
                ? 'Left'
                : 'Right';
              return {
                handedness,
                landmarks: lms.map((p) => ({ x: p.x, y: p.y, z: p.z })),
              };
            });

            drawOverlay(mappedHands);
            setDetectedHands(mappedHands);
            onHandsFrameRef.current?.(mappedHands);

            fpsCounterRef.current.frames += 1;
            const elapsed = now - fpsCounterRef.current.lastTs;
            if (elapsed >= 1000) {
              setFps(Math.round((fpsCounterRef.current.frames * 1000) / elapsed));
              fpsCounterRef.current.frames = 0;
              fpsCounterRef.current.lastTs = now;
            }
          }

          rafRef.current = requestAnimationFrame(processLoop);
        };

        rafRef.current = requestAnimationFrame(processLoop);
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraStatus('permission_denied');
          setErrorMessage(
            'Camera permission denied. Please grant camera access in your browser bar and retry.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraStatus('no_device');
          setErrorMessage('No webcam device was found on this computer.');
        } else {
          setCameraStatus('error');
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to start webcam or hand landmarker.',
          );
        }
      }
    },
    [drawOverlay, ensureLandmarker, refreshDevices, selectedDeviceId, stopCamera, targetFps],
  );

  useEffect(() => {
    return () => {
      stopCamera();
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, [stopCamera]);

  return {
    videoRef,
    canvasRef,
    cameraStatus,
    errorMessage,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    detectedHands,
    fps,
    modelReady,
    startCamera,
    stopCamera,
  };
}
