import { LookGestureTarget } from '../types/index.js';

export interface InteractiveScreenTarget {
  id: string;
  name: string;
  suggestedAction: string;
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number }; // Normalized screen coordinates 0 to 1
}

export const SCREEN_TARGETS: InteractiveScreenTarget[] = [
  {
    id: 'target-browser-link',
    name: 'Browser Control Panel',
    suggestedAction: 'Open LinkedIn workspace tab',
    bounds: { xMin: 0.55, xMax: 0.98, yMin: 0.05, yMax: 0.45 },
  },
  {
    id: 'target-companion-orb',
    name: 'VIVA AI Companion Core',
    suggestedAction: 'Activate voice conversation mode',
    bounds: { xMin: 0.35, xMax: 0.65, yMin: 0.3, yMax: 0.7 },
  },
  {
    id: 'target-media-player',
    name: 'Media Player Context',
    suggestedAction: 'Toggle playback / Pause video',
    bounds: { xMin: 0.02, xMax: 0.45, yMin: 0.55, yMax: 0.95 },
  },
  {
    id: 'target-macro-launcher',
    name: 'Macro Quick Launcher',
    suggestedAction: 'Execute Morning Workspace setup',
    bounds: { xMin: 0.55, xMax: 0.98, yMin: 0.55, yMax: 0.95 },
  },
];

export function resolveLookAndGestureTarget(
  pointLandmark?: { x: number; y: number },
  gazeVector?: { pitch: number; yaw: number; roll: number }
): LookGestureTarget | null {
  if (!pointLandmark && !gazeVector) return null;

  // Invert X because camera feed is mirrored horizontally for the user
  const normalizedPointX = pointLandmark ? 1 - pointLandmark.x : 0.5;
  const normalizedPointY = pointLandmark ? pointLandmark.y : 0.5;

  // Approximate gaze offset (Yaw moves X, Pitch moves Y)
  const gazeX = gazeVector ? 0.5 - (gazeVector.yaw / 100) : normalizedPointX;
  const gazeY = gazeVector ? 0.5 + (gazeVector.pitch / 100) : normalizedPointY;

  // Combined fusion raycast point (weighted 70% pointing, 30% gaze vector)
  const fusedX = pointLandmark ? normalizedPointX * 0.7 + gazeX * 0.3 : gazeX;
  const fusedY = pointLandmark ? normalizedPointY * 0.7 + gazeY * 0.3 : gazeY;

  for (const target of SCREEN_TARGETS) {
    const { xMin, xMax, yMin, yMax } = target.bounds;
    if (fusedX >= xMin && fusedX <= xMax && fusedY >= yMin && fusedY <= yMax) {
      // Calculate center distance for confidence
      const centerX = (xMin + xMax) / 2;
      const centerY = (yMin + yMax) / 2;
      const dist = Math.hypot(fusedX - centerX, fusedY - centerY);
      const confidence = Math.max(0.65, Math.min(0.96, 1 - dist * 1.5));

      return {
        targetId: target.id,
        name: target.name,
        confidence: Number(confidence.toFixed(2)),
        suggestedAction: target.suggestedAction,
        gazeCoords: { x: gazeX, y: gazeY },
        pointCoords: { x: normalizedPointX, y: normalizedPointY },
      };
    }
  }

  return null;
}
