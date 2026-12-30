// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as THREE from 'three';
import { PlanetFactory } from './planets/PlanetFactory';
import { CosmicMotionController } from './controllers/CosmicMotionController';
import { DeepSpaceScene } from './environment/DeepSpaceScene';

// Mock WebGLRenderer & TextureLoader
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  return {
    ...actual,
    TextureLoader: class {
      load(
        _url: string,
        onLoad?: (texture: THREE.Texture) => void,
        _onProgress?: undefined,
        _onError?: undefined
      ) {
        const dummyCanvas = document.createElement('canvas');
        dummyCanvas.width = 16;
        dummyCanvas.height = 16;
        const texture = new actual.CanvasTexture(dummyCanvas);
        onLoad?.(texture);
        return texture;
      }
    },
  };
});

describe('Zyricon Refinement — Planet Composition & Motion Polish', () => {
  let camera: THREE.PerspectiveCamera;
  let controller: CosmicMotionController;
  let factory: PlanetFactory;

  beforeEach(() => {
    camera = new THREE.PerspectiveCamera(45, 1200 / 900, 0.1, 1000);
    camera.position.set(0, 0, 50);
    controller = new CosmicMotionController(camera, false);
    factory = new PlanetFactory({ qualityTier: 'high' });
  });

  it('Requirement B: Configures the new Desktop planet composition correctly', () => {
    const jupiter = factory.createJupiter();
    const saturn = factory.createSaturn();
    const mars = factory.createMars();

    controller.registerPlanets([jupiter, saturn, mars]);
    controller.setViewportMode(false); // Desktop mode

    // 1. Jupiter: large planet, near-center shifted right
    expect(jupiter.restingPosition.x).toBe(28);
    expect(jupiter.restingPosition.y).toBe(2);
    expect(jupiter.restingPosition.z).toBe(-55);
    expect(jupiter.group.scale.x).toBeCloseTo(1.05);

    // 2. Mars: small planet, upper-left
    expect(mars.restingPosition.x).toBe(-28);
    expect(mars.restingPosition.y).toBe(18);
    expect(mars.restingPosition.z).toBe(-70);
    expect(mars.group.scale.x).toBeCloseTo(0.75);

    // 3. Saturn: small planet with ring, lower-left
    expect(saturn.restingPosition.x).toBe(-22);
    expect(saturn.restingPosition.y).toBe(-18);
    expect(saturn.restingPosition.z).toBe(-70);
    expect(saturn.group.scale.x).toBeCloseTo(0.65);
  });

  it('Requirement B: Configures responsive Mobile portrait composition correctly', () => {
    const jupiter = factory.createJupiter();
    const saturn = factory.createSaturn();
    const mars = factory.createMars();

    controller.registerPlanets([jupiter, saturn, mars]);
    controller.setViewportMode(true); // Mobile portrait mode

    // Mobile: Mars top-left, Jupiter center-right, Saturn bottom-left
    expect(mars.restingPosition.x).toBe(-7);
    expect(mars.restingPosition.y).toBe(26);
    expect(mars.restingPosition.z).toBe(-75);
    expect(mars.group.scale.x).toBeCloseTo(0.65);

    expect(jupiter.restingPosition.x).toBe(6);
    expect(jupiter.restingPosition.y).toBe(4);
    expect(jupiter.restingPosition.z).toBe(-65);
    expect(jupiter.group.scale.x).toBeCloseTo(0.75);

    expect(saturn.restingPosition.x).toBe(-6);
    expect(saturn.restingPosition.y).toBe(-22);
    expect(saturn.restingPosition.z).toBe(-75);
    expect(saturn.group.scale.x).toBeCloseTo(0.55);
  });

  it('Requirement C: Planet self-rotation and floating amplitudes are lively with natural differentiation', () => {
    const jupiter = factory.createJupiter();
    const saturn = factory.createSaturn();
    const mars = factory.createMars();

    expect(jupiter.rotationSpeedRadPerSec).toBeCloseTo(0.095, 4);
    expect(saturn.rotationSpeedRadPerSec).toBeCloseTo(0.072, 4);
    expect(mars.rotationSpeedRadPerSec).toBeCloseTo(0.058, 4);

    // Differentiation: Jupiter > Saturn > Mars
    expect(jupiter.rotationSpeedRadPerSec).toBeGreaterThan(saturn.rotationSpeedRadPerSec);
    expect(saturn.rotationSpeedRadPerSec).toBeGreaterThan(mars.rotationSpeedRadPerSec);

    // Enhanced floating buoyancy amplitudes
    expect(jupiter.floatingAmplitude).toBeGreaterThanOrEqual(1.5);
    expect(saturn.floatingAmplitude).toBeGreaterThanOrEqual(1.8);
    expect(mars.floatingAmplitude).toBeGreaterThanOrEqual(1.4);
  });

  it('Parts planets smoothly to the left and right edges when a chat is active, then restores on empty chat', () => {
    const jupiter = factory.createJupiter();
    const saturn = factory.createSaturn();
    const mars = factory.createMars();

    controller.registerPlanets([jupiter, saturn, mars]);
    controller.setViewportMode(false); // Desktop

    // Activate chat and advance ~2.5s so exponential damping settles
    controller.setChatActive(true);
    for (let i = 0; i < 60; i++) {
      controller.update(0.05, i * 0.05);
    }

    // Jupiter parted further right (> 54); Mars & Saturn parted further left (< -52 / < -50)
    expect(jupiter.group.position.x).toBeGreaterThan(54);
    expect(mars.group.position.x).toBeLessThan(-52);
    expect(saturn.group.position.x).toBeLessThan(-50);

    // Return to welcome screen (no chat)
    controller.setChatActive(false);
    for (let i = 0; i < 60; i++) {
      controller.update(0.05, (60 + i) * 0.05);
    }

    expect(Math.abs(jupiter.group.position.x - 28)).toBeLessThan(3);
    expect(Math.abs(mars.group.position.x - -28)).toBeLessThan(3);
    expect(Math.abs(saturn.group.position.x - -22)).toBeLessThan(3);
  });

  it('Snaps planets cleanly to parted left/right positions under prefers-reduced-motion when chat is active', () => {
    const reducedController = new CosmicMotionController(camera, true);
    const jupiter = factory.createJupiter();
    const saturn = factory.createSaturn();
    const mars = factory.createMars();

    reducedController.registerPlanets([jupiter, saturn, mars]);
    reducedController.setViewportMode(false);

    reducedController.setChatActive(true);
    expect(jupiter.group.position.x).toBe(58);
    expect(mars.group.position.x).toBe(-56);
    expect(saturn.group.position.x).toBe(-54);

    // No drift on update
    reducedController.update(0.5, 5.0);
    expect(jupiter.group.position.x).toBe(58);
    expect(mars.group.position.x).toBe(-56);
    expect(saturn.group.position.x).toBe(-54);
  });

  it('Requirement D: Starfield twinkle speeds are +20% faster within range [0.6, 3.0] rad/s', () => {
    const scene = new THREE.Scene();
    const deepSpace = new DeepSpaceScene(scene, 'high', false);

    const starfield = scene.children.find((c) => c instanceof THREE.Points) as THREE.Points;
    expect(starfield).toBeDefined();

    const twinkleAttr = starfield?.geometry.getAttribute('aTwinkle');
    expect(twinkleAttr).toBeDefined();

    if (twinkleAttr) {
      for (let i = 0; i < Math.min(100, twinkleAttr.count); i++) {
        const speed = twinkleAttr.getX(i);
        // Base was [0.5, 2.5], scaled by 1.2 is [0.6, 3.0]
        expect(speed).toBeGreaterThanOrEqual(0.60 - 0.001);
        expect(speed).toBeLessThanOrEqual(3.00 + 0.001);
      }
    }

    deepSpace.dispose();
  });

  it('Requirement C & D: Respects prefers-reduced-motion (freezes rotations, parallax, twinkle)', () => {
    const reducedController = new CosmicMotionController(camera, true);
    const jupiter = factory.createJupiter();
    reducedController.registerPlanets([jupiter]);

    const spinGroup = jupiter.group.children[0]?.children[0];
    const initialRotY = spinGroup?.rotation.y ?? 0;

    reducedController.update(0.016, 1.0);

    // No rotation occurred
    expect(spinGroup?.rotation.y).toBe(initialRotY);

    // Reduced motion starfield has uniform uReducedMotion = 1.0
    const scene = new THREE.Scene();
    const deepSpace = new DeepSpaceScene(scene, 'high', true);
    const starfield = scene.children.find((c) => c instanceof THREE.Points) as THREE.Points;
    const mat = starfield?.material as THREE.ShaderMaterial;
    expect(mat.uniforms.uReducedMotion.value).toBe(1.0);

    deepSpace.dispose();
  });
});
