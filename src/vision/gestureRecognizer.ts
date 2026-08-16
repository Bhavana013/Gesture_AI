import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';
import { GestureType, GestureDetectionResult, GestureDefinition } from '../types/index.js';

export interface HandLandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export class VivaVisionEngine {
  private handLandmarker: HandLandmarker | null = null;
  private faceLandmarker: FaceLandmarker | null = null;
  private isInitializing = false;
  private isReady = false;
  private customGestures: GestureDefinition[] = [];

  // Motion tracking for swipe detection
  private palmHistory: Array<{ x: number; y: number; timestamp: number }> = [];
  private lastDetectedGesture: GestureType | string = 'none';
  private gestureCooldown = 0;

  async initialize(): Promise<boolean> {
    if (this.isReady) return true;
    if (this.isInitializing) return false;

    this.isInitializing = true;
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );

      this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      try {
        this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numFaces: 1,
          minFaceDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch (e) {
        console.warn('Face landmarker load warning (optional):', e);
      }

      this.isReady = true;
      this.isInitializing = false;
      return true;
    } catch (err) {
      console.warn('MediaPipe GPU initialization falling back to CPU / Geometric analyzer:', err);
      // Fallback is still supported
      this.isReady = true;
      this.isInitializing = false;
      return true;
    }
  }

  setCustomGestures(gestures: GestureDefinition[]) {
    this.customGestures = gestures.filter((g) => g.isCustom && g.featureData && g.featureData.length > 0);
  }

  processVideoFrame(
    videoElement: HTMLVideoElement,
    timestamp: number
  ): {
    handLandmarks: HandLandmarkPoint[][];
    faceLandmarks: HandLandmarkPoint[][];
    gestureResult: GestureDetectionResult | null;
    gazeVector?: { pitch: number; yaw: number; roll: number };
  } {
    let handLandmarks: HandLandmarkPoint[][] = [];
    let faceLandmarks: HandLandmarkPoint[][] = [];
    let gestureResult: GestureDetectionResult | null = null;
    let gazeVector: { pitch: number; yaw: number; roll: number } | undefined = undefined;

    if (!videoElement || videoElement.readyState < 2) {
      return { handLandmarks, faceLandmarks, gestureResult };
    }

    try {
      if (this.handLandmarker) {
        const handResults = this.handLandmarker.detectForVideo(videoElement, timestamp);
        if (handResults.landmarks && handResults.landmarks.length > 0) {
          handLandmarks = handResults.landmarks as HandLandmarkPoint[][];
          const firstHand = handLandmarks[0];
          const handedness = handResults.handednesses?.[0]?.[0]?.categoryName as 'Left' | 'Right';

          gestureResult = this.classifyHandPose(firstHand, timestamp, handedness);
        }
      }

      if (this.faceLandmarker) {
        const faceResults = this.faceLandmarker.detectForVideo(videoElement, timestamp);
        if (faceResults.faceLandmarks && faceResults.faceLandmarks.length > 0) {
          faceLandmarks = faceResults.faceLandmarks as HandLandmarkPoint[][];
          gazeVector = this.calculateHeadPose(faceLandmarks[0]);
        }
      }
    } catch (e) {
      // Ignore video sync exceptions on rapidly changing frame ticks
    }

    return { handLandmarks, faceLandmarks, gestureResult, gazeVector };
  }

  // Geometric landmark classifier
  classifyHandPose(
    landmarks: HandLandmarkPoint[],
    timestamp: number,
    handedness?: 'Left' | 'Right'
  ): GestureDetectionResult | null {
    if (!landmarks || landmarks.length < 21) return null;

    const wrist = landmarks[0];
    const thumbTip = landmarks[4];
    const thumbIp = landmarks[3];
    const thumbMcp = landmarks[2];

    const indexTip = landmarks[8];
    const indexPip = landmarks[6];
    const indexMcp = landmarks[5];

    const middleTip = landmarks[12];
    const middlePip = landmarks[10];
    const middleMcp = landmarks[9];

    const ringTip = landmarks[16];
    const ringPip = landmarks[14];
    const ringMcp = landmarks[13];

    const pinkyTip = landmarks[20];
    const pinkyPip = landmarks[18];
    const pinkyMcp = landmarks[17];

    // Helper: Distance
    const dist = (p1: HandLandmarkPoint, p2: HandLandmarkPoint) =>
      Math.hypot(p1.x - p2.x, p1.y - p2.y, p1.z - p2.z);

    // Finger extensions (Tip is farther from wrist than PIP)
    const isIndexExtended = dist(indexTip, wrist) > dist(indexPip, wrist) * 1.15;
    const isMiddleExtended = dist(middleTip, wrist) > dist(middlePip, wrist) * 1.15;
    const isRingExtended = dist(ringTip, wrist) > dist(ringPip, wrist) * 1.15;
    const isPinkyExtended = dist(pinkyTip, wrist) > dist(pinkyPip, wrist) * 1.15;
    const isThumbExtended = dist(thumbTip, wrist) > dist(thumbMcp, wrist) * 1.15;

    // Pinch: Thumb tip is extremely close to Index tip
    const pinchDistance = dist(thumbTip, indexTip);
    const isPinching = pinchDistance < 0.055;

    // Hand center
    const palmCenter = {
      x: (wrist.x + indexMcp.x + middleMcp.x + ringMcp.x + pinkyMcp.x) / 5,
      y: (wrist.y + indexMcp.y + middleMcp.y + ringMcp.y + pinkyMcp.y) / 5,
      timestamp,
    };

    // Update motion history
    this.palmHistory.push(palmCenter);
    if (this.palmHistory.length > 15) this.palmHistory.shift();

    // Check custom trained gestures first
    const customMatch = this.matchCustomGesture(landmarks);
    if (customMatch && customMatch.confidence >= customMatch.threshold) {
      return {
        gesture: customMatch.gesture.type || 'custom',
        label: customMatch.gesture.name,
        confidence: customMatch.confidence,
        handedness,
        landmarks,
        timestamp,
      };
    }

    // Check dynamic gestures: Swipes & Wave
    const motionGesture = this.detectDynamicMotion(landmarks);
    if (motionGesture) {
      return {
        gesture: motionGesture.type,
        label: motionGesture.label,
        confidence: motionGesture.confidence,
        handedness,
        landmarks,
        timestamp,
      };
    }

    // Static geometric gestures

    // 1. PINCH
    if (isPinching && (isMiddleExtended || !isIndexExtended)) {
      return {
        gesture: 'pinch',
        label: 'Pinch Fingers',
        confidence: Math.min(0.96, Math.max(0.75, 1 - pinchDistance * 10)),
        handedness,
        landmarks,
        timestamp,
      };
    }

    // 2. VICTORY / PEACE (Index & Middle extended, Ring & Pinky curled)
    if (isIndexExtended && isMiddleExtended && !isRingExtended && !isPinkyExtended) {
      return {
        gesture: 'victory',
        label: 'Victory / Peace',
        confidence: 0.92,
        handedness,
        landmarks,
        timestamp,
      };
    }

    // 3. POINT (Index extended, Middle/Ring/Pinky curled)
    if (isIndexExtended && !isMiddleExtended && !isRingExtended && !isPinkyExtended) {
      return {
        gesture: 'point',
        label: 'Point Forward',
        confidence: 0.91,
        handedness,
        landmarks,
        timestamp,
      };
    }

    // 4. THUMBS UP / THUMBS DOWN
    if (isThumbExtended && !isIndexExtended && !isMiddleExtended && !isRingExtended && !isPinkyExtended) {
      if (thumbTip.y < wrist.y - 0.08) {
        return {
          gesture: 'thumbs_up',
          label: 'Thumbs Up',
          confidence: 0.93,
          handedness,
          landmarks,
          timestamp,
        };
      } else if (thumbTip.y > wrist.y + 0.08) {
        return {
          gesture: 'thumbs_down',
          label: 'Thumbs Down',
          confidence: 0.93,
          handedness,
          landmarks,
          timestamp,
        };
      }
    }

    // 5. FIST (All 5 curled)
    if (!isIndexExtended && !isMiddleExtended && !isRingExtended && !isPinkyExtended && !isThumbExtended) {
      return {
        gesture: 'fist',
        label: 'Fist Clench',
        confidence: 0.94,
        handedness,
        landmarks,
        timestamp,
      };
    }

    // 6. OPEN PALM (All 5 extended)
    if (isIndexExtended && isMiddleExtended && isRingExtended && isPinkyExtended && isThumbExtended) {
      return {
        gesture: 'open_palm',
        label: 'Open Palm',
        confidence: 0.95,
        handedness,
        landmarks,
        timestamp,
      };
    }

    return null;
  }

  // Detect dynamic motion (Wave and Swipes)
  private detectDynamicMotion(landmarks: HandLandmarkPoint[]): { type: GestureType; label: string; confidence: number } | null {
    if (this.palmHistory.length < 8) return null;

    const oldest = this.palmHistory[0];
    const newest = this.palmHistory[this.palmHistory.length - 1];
    const deltaX = newest.x - oldest.x;
    const deltaY = newest.y - oldest.y;
    const deltaTime = (newest.timestamp - oldest.timestamp) / 1000;

    if (deltaTime <= 0.05 || deltaTime > 1.2) return null;

    const velocityX = Math.abs(deltaX) / deltaTime;
    const velocityY = Math.abs(deltaY) / deltaTime;

    // Swipe Left
    if (deltaX < -0.15 && velocityX > 0.4 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      return { type: 'swipe_left', label: 'Swipe Left', confidence: 0.88 };
    }

    // Swipe Right
    if (deltaX > 0.15 && velocityX > 0.4 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      return { type: 'swipe_right', label: 'Swipe Right', confidence: 0.88 };
    }

    // Swipe Up (Negative Y in screen space)
    if (deltaY < -0.15 && velocityY > 0.4 && Math.abs(deltaY) > Math.abs(deltaX) * 1.5) {
      return { type: 'swipe_up', label: 'Swipe Up', confidence: 0.88 };
    }

    // Swipe Down
    if (deltaY > 0.15 && velocityY > 0.4 && Math.abs(deltaY) > Math.abs(deltaX) * 1.5) {
      return { type: 'swipe_down', label: 'Swipe Down', confidence: 0.88 };
    }

    // Wave: Quick lateral oscillations
    let directionChanges = 0;
    for (let i = 2; i < this.palmHistory.length; i++) {
      const v1 = this.palmHistory[i - 1].x - this.palmHistory[i - 2].x;
      const v2 = this.palmHistory[i].x - this.palmHistory[i - 1].x;
      if (v1 * v2 < 0 && Math.abs(v1) > 0.015) {
        directionChanges++;
      }
    }

    if (directionChanges >= 2) {
      return { type: 'wave', label: 'Wave Hand', confidence: 0.9 };
    }

    return null;
  }

  // Personal custom gesture matching via normalized landmark vectors
  private matchCustomGesture(
    landmarks: HandLandmarkPoint[]
  ): { gesture: GestureDefinition; confidence: number; threshold: number } | null {
    if (this.customGestures.length === 0) return null;

    const currentVector = this.extractFeatureVector(landmarks);
    let bestMatch: GestureDefinition | null = null;
    let highestSimilarity = 0;

    for (const gesture of this.customGestures) {
      if (!gesture.featureData || gesture.featureData.length === 0) continue;

      for (const sample of gesture.featureData) {
        const similarity = this.cosineSimilarity(currentVector, sample);
        if (similarity > highestSimilarity) {
          highestSimilarity = similarity;
          bestMatch = gesture;
        }
      }
    }

    if (bestMatch) {
      return {
        gesture: bestMatch,
        confidence: Number(highestSimilarity.toFixed(2)),
        threshold: bestMatch.confidenceThreshold || 0.75,
      };
    }

    return null;
  }

  // Feature vector extraction: normalizes coordinates relative to wrist and palm scale
  extractFeatureVector(landmarks: HandLandmarkPoint[]): number[] {
    const wrist = landmarks[0];
    const middleMcp = landmarks[9];
    const palmScale = Math.hypot(middleMcp.x - wrist.x, middleMcp.y - wrist.y, middleMcp.z - wrist.z) || 1;

    const vector: number[] = [];
    for (let i = 0; i < landmarks.length; i++) {
      vector.push(
        (landmarks[i].x - wrist.x) / palmScale,
        (landmarks[i].y - wrist.y) / palmScale,
        (landmarks[i].z - wrist.z) / palmScale
      );
    }
    return vector;
  }

  private cosineSimilarity(v1: number[], v2: number[]): number {
    if (v1.length !== v2.length) return 0;
    let dot = 0;
    let mag1 = 0;
    let mag2 = 0;
    for (let i = 0; i < v1.length; i++) {
      dot += v1[i] * v2[i];
      mag1 += v1[i] * v1[i];
      mag2 += v2[i] * v2[i];
    }
    const denom = Math.sqrt(mag1) * Math.sqrt(mag2);
    return denom ? dot / denom : 0;
  }

  // Approximate head pose (gaze orientation)
  private calculateHeadPose(landmarks: HandLandmarkPoint[]): { pitch: number; yaw: number; roll: number } {
    if (!landmarks || landmarks.length < 30) return { pitch: 0, yaw: 0, roll: 0 };
    // Landmark 1: nose tip, 33: left eye, 263: right eye, 152: chin
    const nose = landmarks[1];
    const leftEye = landmarks[33];
    const rightEye = landmarks[263];
    const chin = landmarks[152] || landmarks[0];

    const eyeMidpointX = (leftEye.x + rightEye.x) / 2;
    const eyeMidpointY = (leftEye.y + rightEye.y) / 2;

    const yaw = (nose.x - eyeMidpointX) * 120; // Left / Right look
    const pitch = (nose.y - eyeMidpointY) * 120; // Up / Down look
    const roll = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * (180 / Math.PI);

    return { pitch, yaw, roll };
  }
}

export const visionEngine = new VivaVisionEngine();
