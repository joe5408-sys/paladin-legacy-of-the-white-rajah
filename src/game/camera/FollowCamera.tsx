import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  CAMERA_DISTANCE,
  CAMERA_FOLLOW_SHARPNESS,
  CAMERA_PITCH_DEG,
  CAMERA_VIEW_HEIGHT,
} from '../core/constants';
import { cameraLead } from '../player/motion';

interface FollowCameraProps {
  target: React.MutableRefObject<THREE.Vector3>;
  /** World units visible vertically (smaller = closer). */
  viewHeight?: number;
}

const pitch = THREE.MathUtils.degToRad(CAMERA_PITCH_DEG);
/** Fixed offset from the look-at point: up and toward the viewer (+Z). */
const OFFSET = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(
  CAMERA_DISTANCE,
);
/** Look slightly above the feet so the character sits near screen centre. */
const LOOK_HEIGHT = 0.6;

/**
 * Fixed-angle orthographic camera that smoothly tracks a target.
 * Uses frame-rate-independent exponential smoothing.
 */
export function FollowCamera({ target, viewHeight = CAMERA_VIEW_HEIGHT }: FollowCameraProps) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const focus = useRef(new THREE.Vector3());
  // The target's recent velocity (smoothed), to look a little ahead of it.
  const last = useRef(new THREE.Vector3());
  const velocity = useRef({ x: 0, z: 0 });
  const goal = useRef(new THREE.Vector3());

  // Snap to the target immediately on mount so the first frame is not a pan.
  useLayoutEffect(() => {
    focus.current.copy(target.current);
    last.current.copy(target.current);
    camera.position.set(focus.current.x, LOOK_HEIGHT, focus.current.z).add(OFFSET);
    camera.lookAt(focus.current.x, LOOK_HEIGHT, focus.current.z);
  }, [camera, target]);

  // Keep a constant number of world units visible vertically at any window size.
  useLayoutEffect(() => {
    if (camera instanceof THREE.OrthographicCamera) {
      camera.zoom = size.height / viewHeight;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.height, viewHeight]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const t = 1 - Math.exp(-CAMERA_FOLLOW_SHARPNESS * dt);
    if (dt > 0) {
      const dx = target.current.x - last.current.x;
      const dz = target.current.z - last.current.z;
      // A jump of more than a unit in one frame is a teleport (scene change), not movement.
      const moved = Math.hypot(dx, dz) < 1 ? { x: dx / dt, z: dz / dt } : { x: 0, z: 0 };
      const k = 1 - Math.exp(-8 * dt);
      velocity.current.x += (moved.x - velocity.current.x) * k;
      velocity.current.z += (moved.z - velocity.current.z) * k;
    }
    last.current.copy(target.current);
    const lead = cameraLead(velocity.current);
    goal.current.set(target.current.x + lead.x, target.current.y, target.current.z + lead.z);
    focus.current.lerp(goal.current, t);
    camera.position.set(
      focus.current.x + OFFSET.x,
      LOOK_HEIGHT + OFFSET.y,
      focus.current.z + OFFSET.z,
    );
    camera.lookAt(focus.current.x, LOOK_HEIGHT, focus.current.z);
  });

  return null;
}
