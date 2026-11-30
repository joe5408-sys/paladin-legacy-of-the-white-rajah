import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type * as THREE from 'three';
import { CHARACTERS } from '../../data/characters';
import type { Box, Vec2 } from '../core/collision';
import { moveWithCollision } from '../core/collision';
import { PLAYER_RADIUS, PLAYER_SPEED } from '../core/constants';
import { gameStore } from '../core/gameStore';
import { playerTracker } from '../core/playerTracker';
import type { Direction } from '../core/input';
import { audio } from '../audio/audio';
import { touchStick } from '../input/touch';
import { Dust } from './Dust';
import { easeVelocity, facingFor, targetVelocity } from './motion';
import { useDirectionalInput } from '../core/useDirectionalInput';
import { frameColumn } from './animation';
import { setSpriteFrame, SpriteBody, useCharacterTexture } from './spriteBody';

interface PlayerProps {
  start: Vec2;
  startFacing?: Direction;
  colliders: readonly Box[];
  bounds: Box;
  /** Shared, mutated every frame; the camera and interaction system read it. */
  positionRef: React.MutableRefObject<THREE.Vector3>;
}

export function Player({ start, startFacing = 'south', colliders, bounds, positionRef }: PlayerProps) {
  const input = useDirectionalInput();
  const texture = useCharacterTexture(CHARACTERS.adrian);
  const group = useRef<THREE.Group>(null);
  const state = useRef({
    pos: { ...start } as Vec2,
    facing: startFacing as Direction,
    vel: { x: 0, z: 0 },
    moving: false,
    running: false,
    /** Walk phase while moving (seconds at walking speed), or seconds standing. */
    stateTime: 0,
    column: 0,
  });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1); // clamp long frames (tab switch) to avoid big jumps
    const s = state.current;
    // No movement while a conversation, menu or anything else has control.
    const g = gameStore.getState();
    const blocked = g.mode !== 'explore' || g.paused;
    const stick = touchStick.current;
    const dir = blocked ? null : (stick ?? input.vector());
    const running = !!dir && (stick ? stick.running : input.running);
    // Control taken away (a conversation, a menu): stop at once rather than slide.
    s.vel = blocked ? { x: 0, z: 0 } : easeVelocity(s.vel, targetVelocity(dir, stick?.scale ?? 1, running), dt);
    const speed = Math.hypot(s.vel.x, s.vel.z);
    if (speed > 1e-4) {
      s.pos = moveWithCollision(s.pos, { x: s.vel.x * dt, z: s.vel.z * dt }, PLAYER_RADIUS, colliders, bounds);
    }
    s.facing = facingFor(s.vel, s.facing);
    const moving = speed > 0.3;
    if (moving !== s.moving) s.stateTime = 0;
    s.moving = moving;
    s.running = moving && running;
    // The walk animates with actual speed, so a run steps faster and a slow push slower.
    s.stateTime += moving ? (dt * speed) / PLAYER_SPEED : dt;
    const column = frameColumn(s.moving, s.stateTime);
    if (moving && column !== s.column && (column === 2 || column === 3)) audio.play('step');
    s.column = column;

    setSpriteFrame(texture, s.facing, column);
    group.current?.position.set(s.pos.x, 0, s.pos.z);
    positionRef.current.set(s.pos.x, 0, s.pos.z);
    playerTracker.x = s.pos.x;
    playerTracker.z = s.pos.z;
    playerTracker.facing = s.facing;
    playerTracker.moving = s.moving;
    playerTracker.running = s.running;
  });

  return (
    <>
      <group ref={group} position={[start.x, 0, start.z]}>
        <SpriteBody texture={texture} />
      </group>
      <Dust />
    </>
  );
}
