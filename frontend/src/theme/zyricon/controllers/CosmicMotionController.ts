/**
 * ZYRICON COSMIC ATMOSPHERE — COSMIC MOTION CONTROLLER
 *
 * Implements:
 * 1. Delta-time based planetary axial rotation (rad/s * dt).
 * 2. Lively 3D harmonic floating motion & subtle orbital tilt precession.
 * 3. Smooth side-parting when a chat is active (planets glide outward left & right).
 * 4. Smooth, clamped pointer parallax with exponential decay.
 * 5. prefers-reduced-motion compliance (freezes rotation, floating, and parallax).
 * 6. Entrance Animation API (cubic ease-out, onFirstFrame, onComplete, cancellable).
 */

import * as THREE from 'three';
import type { EntranceAnimationConfig, PlanetId, PlanetMeshGroup } from '../types';

export class CosmicMotionController {
  private planets: PlanetMeshGroup[] = [];
  private baseTilts = new Map<PlanetId, { x: number; z: number }>();
  private camera: THREE.PerspectiveCamera | null = null;

  private isReducedMotion = false;
  private isPaused = false;
  private isPortrait = false;
  private layoutInitialized = false;

  // Chat-active side-parting state (0 = welcome resting, 1 = parted to left & right)
  private isChatActive = false;
  private chatSpreadProgress = 0;

  // Pointer Parallax state
  private targetParallax = new THREE.Vector2(0, 0);
  private currentParallax = new THREE.Vector2(0, 0);
  private readonly maxParallax = new THREE.Vector2(1.4, 0.7); // Max camera displacement

  // Entrance Animation state
  private activeEntrance: {
    intentId: number;
    startTime: number;
    durationMs: number;
    hasReportedFirstFrame: boolean;
    onFirstFrame?: () => void;
    onComplete?: () => void;
  } | null = null;

  constructor(
    camera: THREE.PerspectiveCamera,
    prefersReducedMotion = false,
    initialChatActive = false
  ) {
    this.camera = camera;
    this.isReducedMotion = prefersReducedMotion;
    this.isChatActive = initialChatActive;
    this.chatSpreadProgress = initialChatActive ? 1 : 0;
  }

  public registerPlanets(planets: PlanetMeshGroup[]): void {
    this.planets = planets;
    this.baseTilts.clear();
    for (const planet of planets) {
      const tiltGroup = planet.group.children[0];
      if (tiltGroup) {
        this.baseTilts.set(planet.id, {
          x: tiltGroup.rotation.x,
          z: tiltGroup.rotation.z,
        });
      }
    }
    this.layoutInitialized = false;
    this.setViewportMode(this.isPortrait);
    this.setRestingPositions();
  }

  public setChatActive(active: boolean): void {
    if (this.isChatActive === active) return;
    this.isChatActive = active;
    if (this.isReducedMotion) {
      this.chatSpreadProgress = active ? 1 : 0;
      this.setRestingPositions();
    }
  }

  public setReducedMotion(reduced: boolean): void {
    this.isReducedMotion = reduced;
    if (reduced) {
      this.cancelEntranceAnimation();
      this.chatSpreadProgress = this.isChatActive ? 1 : 0;
      this.setRestingPositions();
      this.resetBaseTilts();
      this.currentParallax.set(0, 0);
      this.targetParallax.set(0, 0);
      if (this.camera) {
        this.camera.position.set(0, 0, 50);
      }
    }
  }

  private resetBaseTilts(): void {
    for (const planet of this.planets) {
      const tiltGroup = planet.group.children[0];
      const base = this.baseTilts.get(planet.id);
      if (tiltGroup && base) {
        tiltGroup.rotation.x = base.x;
        tiltGroup.rotation.z = base.z;
      }
    }
  }

  /**
   * Returns outward X/Y/Z offset applied when a chat is active so planets frame
   * the left and right edges and keep the central conversation corridor open.
   */
  private getChatSpreadOffset(planetId: PlanetId): { x: number; y: number; z: number } {
    if (this.isPortrait) {
      if (planetId === 'jupiter') return { x: 20, y: 2, z: -10 };
      if (planetId === 'mars') return { x: -20, y: 3, z: -8 };
      return { x: -20, y: -2, z: -8 }; // saturn
    }

    if (planetId === 'jupiter') return { x: 30, y: 2, z: -12 }; // glides further right (28 -> 58)
    if (planetId === 'mars') return { x: -28, y: 5, z: -8 }; // glides further left (-28 -> -56)
    return { x: -32, y: -3, z: -10 }; // saturn glides further left (-22 -> -54)
  }

  /**
   * Adapts planetary layout responsively between wide landscape and narrow mobile portrait.
   */
  public setViewportMode(isPortrait: boolean): void {
    if (this.layoutInitialized && this.isPortrait === isPortrait && this.planets.length > 0) return;
    this.isPortrait = isPortrait;
    this.layoutInitialized = true;

    for (const planet of this.planets) {
      if (isPortrait) {
        // Mobile Portrait Composition: Serpentine flow from top-left Mars, center-right Jupiter, bottom-left Saturn
        if (planet.id === 'jupiter') {
          planet.restingPosition.set(6, 4, -65);
          planet.group.scale.setScalar(0.75);
        } else if (planet.id === 'saturn') {
          planet.restingPosition.set(-6, -22, -75);
          planet.group.scale.setScalar(0.55);
        } else if (planet.id === 'mars') {
          planet.restingPosition.set(-7, 26, -75);
          planet.group.scale.setScalar(0.65);
        }
      } else {
        // Desktop Composition:
        // - Mars: small, upper-left
        // - Saturn: small with full ring, lower-left (0 clipping)
        // - Jupiter: large, near-center shifted right
        if (planet.id === 'jupiter') {
          planet.restingPosition.set(28, 2, -55);
          planet.group.scale.setScalar(1.05);
        } else if (planet.id === 'saturn') {
          planet.restingPosition.set(-22, -18, -70);
          planet.group.scale.setScalar(0.65);
        } else if (planet.id === 'mars') {
          planet.restingPosition.set(-28, 18, -70);
          planet.group.scale.setScalar(0.75);
        }
      }
    }

    if (!this.activeEntrance) {
      this.setRestingPositions();
    }
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public setPointerNormalized(normX: number, normY: number): void {
    if (this.isReducedMotion) return;
    // Clamped pointer coordinates [-1, 1]
    const clampedX = Math.max(-1, Math.min(1, normX));
    const clampedY = Math.max(-1, Math.min(1, normY));
    this.targetParallax.set(clampedX * this.maxParallax.x, -clampedY * this.maxParallax.y);
  }

  public resetPointer(): void {
    this.targetParallax.set(0, 0);
  }

  /**
   * Snaps all planets directly to their calibrated resting positions (plus active chat spread if parted).
   */
  public setRestingPositions(): void {
    for (const planet of this.planets) {
      const spread = this.getChatSpreadOffset(planet.id);
      planet.group.position.set(
        planet.restingPosition.x + spread.x * this.chatSpreadProgress,
        planet.restingPosition.y + spread.y * this.chatSpreadProgress,
        planet.restingPosition.z + spread.z * this.chatSpreadProgress
      );
    }
  }

  /**
   * Triggers an entrance animation.
   * Interpolates planets from restingPosition + entranceStartOffset -> restingPosition.
   */
  public triggerEntranceAnimation(config: EntranceAnimationConfig): void {
    if (this.isReducedMotion) {
      // In reduced-motion mode, immediately rest and report completion
      this.setRestingPositions();
      config.onFirstFrame?.();
      config.onComplete?.();
      return;
    }

    const durationMs = config.durationMs ?? 1400;

    this.activeEntrance = {
      intentId: config.intentId,
      startTime: performance.now(),
      durationMs,
      hasReportedFirstFrame: false,
      onFirstFrame: config.onFirstFrame,
      onComplete: config.onComplete,
    };

    // Position planets at entrance start offsets
    for (const planet of this.planets) {
      const spread = this.getChatSpreadOffset(planet.id);
      planet.group.position.set(
        planet.restingPosition.x + spread.x * this.chatSpreadProgress + planet.entranceStartOffset.x,
        planet.restingPosition.y + spread.y * this.chatSpreadProgress + planet.entranceStartOffset.y,
        planet.restingPosition.z + spread.z * this.chatSpreadProgress + planet.entranceStartOffset.z
      );
    }
  }

  /**
   * Cancels active entrance animation without snapping erratically.
   */
  public cancelEntranceAnimation(): void {
    if (this.activeEntrance) {
      this.activeEntrance = null;
      this.setRestingPositions();
    }
  }

  /**
   * Main per-frame update loop.
   * Calculates rotations, 3D float harmonics, chat side-parting, parallax lerp, and entrance easing.
   */
  public update(deltaSec: number, elapsedSec: number): void {
    if (this.isPaused) return;

    // 1. Process Entrance Animation if active
    let entranceOffsetFactor = 0.0;
    if (this.activeEntrance) {
      const now = performance.now();
      const elapsed = now - this.activeEntrance.startTime;
      const progress = Math.min(Math.max(elapsed / this.activeEntrance.durationMs, 0.0), 1.0);

      // Report first frame callback
      if (!this.activeEntrance.hasReportedFirstFrame) {
        this.activeEntrance.hasReportedFirstFrame = true;
        this.activeEntrance.onFirstFrame?.();
      }

      // Cubic ease-out: f(t) = 1 - (1 - t)^3
      // offsetFactor goes from 1.0 (start) down to 0.0 (rested)
      const easeOut = 1.0 - Math.pow(1.0 - progress, 3);
      entranceOffsetFactor = 1.0 - easeOut;

      if (progress >= 1.0) {
        const completedCb = this.activeEntrance.onComplete;
        this.activeEntrance = null;
        entranceOffsetFactor = 0.0;
        completedCb?.();
      }
    }

    // 2. Smooth chat-active side-parting interpolation
    const targetSpread = this.isChatActive ? 1 : 0;
    if (this.isReducedMotion) {
      this.chatSpreadProgress = targetSpread;
    } else if (Math.abs(targetSpread - this.chatSpreadProgress) > 0.0005) {
      const damping = 1 - Math.exp(-3.2 * Math.max(deltaSec, 0));
      this.chatSpreadProgress += (targetSpread - this.chatSpreadProgress) * damping;
    } else {
      this.chatSpreadProgress = targetSpread;
    }

    // 3. Parallax camera tracking
    if (this.camera && !this.isReducedMotion) {
      const lerpSpeed = Math.min(1.0, 3.8 * deltaSec);
      this.currentParallax.lerp(this.targetParallax, lerpSpeed);
      this.camera.position.x = this.currentParallax.x;
      this.camera.position.y = this.currentParallax.y;
      this.camera.position.z = 50;
      this.camera.lookAt(0, 0, 0);
    }

    // 4. Update each planet's rotation, orbital wobble, and position
    for (const planet of this.planets) {
      const tiltGroup = planet.group.children[0];
      const spinGroup = tiltGroup?.children[0];

      // A. Axial rotation + subtle orbital tilt precession
      if (spinGroup && !this.isReducedMotion) {
        spinGroup.rotation.y += planet.rotationSpeedRadPerSec * deltaSec;
      }
      if (tiltGroup && !this.isReducedMotion) {
        const base = this.baseTilts.get(planet.id);
        if (base) {
          const wobble = Math.sin(elapsedSec * planet.floatingFrequency * 0.65 + planet.floatingPhase) * 0.04;
          tiltGroup.rotation.x = base.x + wobble * 0.65;
          tiltGroup.rotation.z = base.z + wobble;
        }
      }

      // B. 3D orbital floating calculation
      let floatY = 0;
      let floatX = 0;
      let floatZ = 0;
      if (!this.isReducedMotion) {
        floatY = Math.sin(elapsedSec * planet.floatingFrequency + planet.floatingPhase) * planet.floatingAmplitude;
        floatX = Math.cos(elapsedSec * planet.floatingFrequency * 0.72 + planet.floatingPhase) * (planet.floatingAmplitude * 0.58);
        floatZ = Math.sin(elapsedSec * planet.floatingFrequency * 0.52 + planet.floatingPhase * 1.3) * (planet.floatingAmplitude * 0.65);
      }

      // C. Base resting position + chat side-parting offset + float offset + entrance offset
      const spread = this.getChatSpreadOffset(planet.id);
      planet.group.position.x = planet.restingPosition.x + spread.x * this.chatSpreadProgress + floatX;
      planet.group.position.y = planet.restingPosition.y + spread.y * this.chatSpreadProgress + floatY;
      planet.group.position.z = planet.restingPosition.z + spread.z * this.chatSpreadProgress + floatZ;

      if (entranceOffsetFactor > 0.0) {
        planet.group.position.x += planet.entranceStartOffset.x * entranceOffsetFactor;
        planet.group.position.y += planet.entranceStartOffset.y * entranceOffsetFactor;
        planet.group.position.z += planet.entranceStartOffset.z * entranceOffsetFactor;
      }
    }
  }

  public dispose(): void {
    this.activeEntrance = null;
    this.planets = [];
    this.baseTilts.clear();
    this.camera = null;
  }
}
