import React, { useEffect, useRef, useState, useCallback } from 'react';
import { visionEngine, HandLandmarkPoint } from '../vision/gestureRecognizer.js';
import { GestureDetectionResult } from '../types/index.js';
import { Camera, CameraOff, Eye, Sparkles, RefreshCw, AlertTriangle, ShieldCheck } from 'lucide-react';

interface CameraViewProps {
  onGestureDetected?: (result: GestureDetectionResult) => void;
  onGazeVector?: (gaze: { pitch: number; yaw: number; roll: number }) => void;
  onPointCoordinates?: (coords: { x: number; y: number } | undefined) => void;
  sensitivity?: number;
  showLandmarks?: boolean;
}

export const CameraView: React.FC<CameraViewProps> = ({
  onGestureDetected,
  onGazeVector,
  onPointCoordinates,
  sensitivity = 0.75,
  showLandmarks = true,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isLoadingVision, setIsLoadingVision] = useState(true);
  const [currentGesture, setCurrentGesture] = useState<GestureDetectionResult | null>(null);
  const [fps, setFps] = useState<number>(0);

  const lastFrameTimeRef = useRef<number>(Date.now());
  const frameCountRef = useRef<number>(0);
  const lastGestureRef = useRef<string>('');
  const lastGestureTimeRef = useRef<number>(0);
  const lastGazeEmitTimeRef = useRef<number>(0);
  const lastPointEmitTimeRef = useRef<number>(0);
  const lastPointStateRef = useRef<boolean>(false);

  // Keep latest callback references in refs to decouple from effect dependencies
  const onGestureDetectedRef = useRef(onGestureDetected);
  onGestureDetectedRef.current = onGestureDetected;

  const onGazeVectorRef = useRef(onGazeVector);
  onGazeVectorRef.current = onGazeVector;

  const onPointCoordinatesRef = useRef(onPointCoordinates);
  onPointCoordinatesRef.current = onPointCoordinates;

  // Initialize MediaPipe vision engine
  useEffect(() => {
    let isMounted = true;
    setIsLoadingVision(true);
    visionEngine.initialize().then(() => {
      if (isMounted) setIsLoadingVision(false);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Camera start / stop lifecycle
  const startCamera = useCallback(async () => {
    setPermissionError(null);
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setIsCameraActive(true);
        };
      }
    } catch (err: any) {
      console.error('Camera access error:', err);
      setPermissionError(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please grant webcam access in your browser.'
          : 'Unable to start camera. Please check your camera settings.'
      );
      setIsCameraActive(false);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current);
    }
    setIsCameraActive(false);
    setCurrentGesture(null);
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  // Main real-time Vision processing loop
  useEffect(() => {
    if (!isCameraActive || isLoadingVision) return;

    let isRunning = true;

    const processLoop = () => {
      if (!isRunning) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState >= 2) {
        const width = video.videoWidth || 640;
        const height = video.videoHeight || 480;

        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, width, height);

          const now = Date.now();
          const result = visionEngine.processVideoFrame(video, now);

          // Update FPS metric
          frameCountRef.current++;
          if (now - lastFrameTimeRef.current >= 1000) {
            setFps(frameCountRef.current);
            frameCountRef.current = 0;
            lastFrameTimeRef.current = now;
          }

          // Emit gaze vector if available (throttled to ~150ms)
          if (result.gazeVector && onGazeVectorRef.current && now - lastGazeEmitTimeRef.current > 150) {
            lastGazeEmitTimeRef.current = now;
            onGazeVectorRef.current(result.gazeVector);
          }

          // Draw landmarks and evaluate gestures
          if (result.handLandmarks && result.handLandmarks.length > 0) {
            const hand = result.handLandmarks[0];

            // Pointing coordinate for look + gesture (throttled or on state flip)
            if (result.gestureResult?.gesture === 'point') {
              const indexTip = hand[8];
              if (
                onPointCoordinatesRef.current &&
                (!lastPointStateRef.current || now - lastPointEmitTimeRef.current > 100)
              ) {
                lastPointStateRef.current = true;
                lastPointEmitTimeRef.current = now;
                onPointCoordinatesRef.current({ x: indexTip.x, y: indexTip.y });
              }
            } else {
              if (lastPointStateRef.current) {
                lastPointStateRef.current = false;
                if (onPointCoordinatesRef.current) onPointCoordinatesRef.current(undefined);
              }
            }

            if (showLandmarks) {
              drawHandSkeleton(ctx, hand, width, height);
            }

            if (result.gestureResult) {
              const gesture = result.gestureResult;
              // Only update local UI state if the gesture changed
              if (lastGestureRef.current !== gesture.gesture) {
                setCurrentGesture(gesture);
              }

              // Cooldown to avoid trigger spamming (1.0s per unique action)
              if (
                now - lastGestureTimeRef.current > 1000 ||
                lastGestureRef.current !== gesture.gesture
              ) {
                lastGestureRef.current = gesture.gesture;
                lastGestureTimeRef.current = now;
                if (onGestureDetectedRef.current) {
                  onGestureDetectedRef.current(gesture);
                }
              }
            } else {
              if (lastGestureRef.current !== '') {
                lastGestureRef.current = '';
                setCurrentGesture(null);
              }
            }
          } else {
            if (lastGestureRef.current !== '') {
              lastGestureRef.current = '';
              setCurrentGesture(null);
            }
            if (lastPointStateRef.current) {
              lastPointStateRef.current = false;
              if (onPointCoordinatesRef.current) onPointCoordinatesRef.current(undefined);
            }
          }

          // Optional face gaze indicator overlay
          if (result.faceLandmarks && result.faceLandmarks.length > 0 && showLandmarks) {
            drawFaceGazeMarker(ctx, result.faceLandmarks[0], result.gazeVector, width, height);
          }
        }
      }

      animFrameIdRef.current = requestAnimationFrame(processLoop);
    };

    animFrameIdRef.current = requestAnimationFrame(processLoop);

    return () => {
      isRunning = false;
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    };
  }, [isCameraActive, isLoadingVision, showLandmarks]);

  // Canvas drawing helpers
  const drawHandSkeleton = (
    ctx: CanvasRenderingContext2D,
    landmarks: HandLandmarkPoint[],
    width: number,
    height: number
  ) => {
    // Hand connections
    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
      [0, 5], [5, 6], [6, 7], [7, 8], // Index
      [5, 9], [9, 10], [10, 11], [11, 12], // Middle
      [9, 13], [13, 14], [14, 15], [15, 16], // Ring
      [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
      [0, 17], // Palm base
    ];

    // Draw bones
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    for (const [start, end] of connections) {
      const p1 = landmarks[start];
      const p2 = landmarks[end];
      ctx.beginPath();
      // Mirror X coordinate visually for natural user intuition
      ctx.moveTo((1 - p1.x) * width, p1.y * height);
      ctx.lineTo((1 - p2.x) * width, p2.y * height);
      ctx.stroke();
    }

    // Draw joints
    for (let i = 0; i < landmarks.length; i++) {
      const p = landmarks[i];
      const x = (1 - p.x) * width;
      const y = p.y * height;

      ctx.beginPath();
      ctx.arc(x, y, i === 4 || i === 8 || i === 12 || i === 16 || i === 20 ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = i === 8 ? '#38bdf8' : i === 4 ? '#34d399' : '#818cf8';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    // Draw bounding box
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    for (const p of landmarks) {
      minX = Math.min(minX, 1 - p.x);
      maxX = Math.max(maxX, 1 - p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      (minX - 0.03) * width,
      (minY - 0.03) * height,
      (maxX - minX + 0.06) * width,
      (maxY - minY + 0.06) * height
    );
  };

  const drawFaceGazeMarker = (
    ctx: CanvasRenderingContext2D,
    landmarks: HandLandmarkPoint[],
    gaze: { pitch: number; yaw: number; roll: number } | undefined,
    width: number,
    height: number
  ) => {
    if (!landmarks || landmarks.length < 5) return;
    const nose = landmarks[1];
    if (!nose) return;

    const noseX = (1 - nose.x) * width;
    const noseY = nose.y * height;

    ctx.beginPath();
    ctx.arc(noseX, noseY, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#f43f5e';
    ctx.fill();

    if (gaze) {
      ctx.beginPath();
      ctx.moveTo(noseX, noseY);
      // Raycast vector from nose
      ctx.lineTo(noseX - gaze.yaw * 1.5, noseY + gaze.pitch * 1.5);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };

  return (
    <div id="camera-view-panel" className="relative w-full h-full bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col items-center justify-center">
      {/* Video element (Mirrored) */}
      <video
        ref={videoRef}
        playsInline
        muted
        className="w-full h-full object-cover -scale-x-100"
      />

      {/* Real-time Canvas Landmark Layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none object-cover"
      />

      {/* Permission / Fallback State Overlay */}
      {permissionError && (
        <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-20">
          <AlertTriangle className="w-12 h-12 text-amber-400 mb-3" />
          <h4 className="text-base font-semibold text-slate-100 mb-1">Webcam Permission Required</h4>
          <p className="text-xs text-slate-400 max-w-xs mb-4">{permissionError}</p>
          <button
            onClick={startCamera}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg flex items-center gap-2 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Grant Camera Access
          </button>
        </div>
      )}

      {/* Loading Vision Engine */}
      {isLoadingVision && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-4 z-10">
          <div className="w-8 h-8 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mb-2" />
          <span className="text-xs text-slate-300 font-mono">Initializing MediaPipe Vision Tasks...</span>
        </div>
      )}

      {/* Top HUD Badges */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-slate-900/85 backdrop-blur-md border border-slate-700 text-[11px] font-mono text-slate-200 flex items-center gap-1.5 shadow">
            <span className={`w-2 h-2 rounded-full ${isCameraActive ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
            {isCameraActive ? 'LIVE VISION' : 'CAMERA OFF'}
          </span>
          {isCameraActive && (
            <span className="px-2 py-0.5 rounded bg-slate-900/70 border border-slate-800 text-[10px] font-mono text-slate-400">
              {fps} FPS
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            onClick={() => (isCameraActive ? stopCamera() : startCamera())}
            title={isCameraActive ? 'Turn camera off' : 'Turn camera on'}
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-300 transition"
          >
            {isCameraActive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Bottom Gesture Detection HUD */}
      {currentGesture && (
        <div className="absolute bottom-3 left-3 right-3 z-10 pointer-events-none">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 backdrop-blur-md border border-sky-500/40 shadow-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
              <div>
                <div className="text-xs font-bold text-sky-200 tracking-wide font-mono">
                  {currentGesture.label.toUpperCase()}
                </div>
                <div className="text-[10px] text-slate-400">
                  Hand: {currentGesture.handedness || 'Detected'}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end">
              <span className="text-xs font-mono font-bold text-sky-400">
                {Math.round(currentGesture.confidence * 100)}%
              </span>
              <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 rounded-full"
                  style={{ width: `${Math.round(currentGesture.confidence * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
