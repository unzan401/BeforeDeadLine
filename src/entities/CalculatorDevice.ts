import * as THREE from 'three';
import type { MaterialLibrary } from '../assets/MaterialLibrary';
import { createKeycapTexture } from '../assets/ProceduralTextures';
import type { CalcKeyId, CalcScreenState } from '../game/levels';

interface KeyLayoutSpec {
  id: CalcKeyId;
  label: string;
  subLabel?: string;
  row: number;
  col: number;
  role: 'num' | 'op' | 'fn' | 'eq' | 'danger';
}

const KEY_LAYOUT: KeyLayoutSpec[] = [
  { id: 'C', label: 'C', subLabel: 'CLR', row: 0, col: 0, role: 'danger' },
  { id: 'BACK', label: '⌫', subLabel: 'DEL', row: 0, col: 1, role: 'fn' },
  { id: 'SIGN', label: '±', row: 0, col: 2, role: 'fn' },
  { id: 'PCT', label: '%', row: 0, col: 3, role: 'fn' },

  { id: '7', label: '7', row: 1, col: 0, role: 'num' },
  { id: '8', label: '8', row: 1, col: 1, role: 'num' },
  { id: '9', label: '9', row: 1, col: 2, role: 'num' },
  { id: 'DIV', label: '÷', row: 1, col: 3, role: 'op' },

  { id: '4', label: '4', row: 2, col: 0, role: 'num' },
  { id: '5', label: '5', row: 2, col: 1, role: 'num' },
  { id: '6', label: '6', row: 2, col: 2, role: 'num' },
  { id: 'MUL', label: '×', row: 2, col: 3, role: 'op' },

  { id: '1', label: '1', row: 3, col: 0, role: 'num' },
  { id: '2', label: '2', row: 3, col: 1, role: 'num' },
  { id: '3', label: '3', row: 3, col: 2, role: 'num' },
  { id: 'SUB', label: '-', row: 3, col: 3, role: 'op' },

  { id: '0', label: '0', row: 4, col: 0, role: 'num' },
  { id: 'DOT', label: '.', row: 4, col: 1, role: 'num' },
  { id: 'EQ', label: '=', row: 4, col: 2, role: 'eq' },
  { id: 'ADD', label: '+', row: 4, col: 3, role: 'op' },
];

const ROLE_COLORS: Record<KeyLayoutSpec['role'], { bg: string; fg: string; side: string }> = {
  num: { bg: '#e9e4d9', fg: '#161b22', side: '#bfb8aa' },
  fn: { bg: '#374151', fg: '#f8fafc', side: '#262d38' },
  op: { bg: '#b45309', fg: '#ffffff', side: '#7c3706' },
  eq: { bg: '#15803d', fg: '#ffffff', side: '#0f572a' },
  danger: { bg: '#b91c1c', fg: '#ffffff', side: '#7f1d1d' },
};

interface KeyVisual {
  id: CalcKeyId;
  group: THREE.Group;
  capMesh: THREE.Mesh;
  topMaterial: THREE.MeshStandardMaterial;
  sideMaterial: THREE.MeshStandardMaterial;
  baseY: number;
  pressAmount: number;
  hovered: boolean;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
  return shape;
}

export class CalculatorDevice {
  readonly root = new THREE.Group();
  readonly bodyTiltGroup = new THREE.Group();
  readonly interactiveMeshes: THREE.Object3D[] = [];

  private readonly keys = new Map<CalcKeyId, KeyVisual>();
  private readonly screenCanvas: HTMLCanvasElement;
  private readonly screenTexture: THREE.CanvasTexture;
  private readonly screenMaterial: THREE.MeshStandardMaterial;
  private readonly statusLedMat: THREE.MeshStandardMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private lastScreen: CalcScreenState = {
    expression: '',
    display: '0',
    statusTag: 'v0.1',
    isError: false,
  };
  private deviceVerdict: 'idle' | 'approved' | 'rejected' = 'idle';
  private elapsed = 0;

  constructor(private readonly materials: MaterialLibrary) {
    this.root.name = 'CalculatorDevice';

    // Screen CanvasTexture
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 512;
    this.screenCanvas.height = 256;
    this.screenTexture = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTexture.colorSpace = THREE.SRGBColorSpace;
    this.screenTexture.anisotropy = 4;
    this.disposables.push(this.screenTexture);

    this.screenMaterial = new THREE.MeshStandardMaterial({
      map: this.screenTexture,
      emissiveMap: this.screenTexture,
      emissive: new THREE.Color('#d7fff0'),
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.05,
    });
    this.disposables.push(this.screenMaterial);

    this.statusLedMat = new THREE.MeshStandardMaterial({
      color: '#f5ba49',
      emissive: new THREE.Color('#f5ba49'),
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.1,
    });
    this.disposables.push(this.statusLedMat);

    this.buildDock();
    this.buildBodyAndKeys();
    this.renderScreen(this.lastScreen);
  }

  private buildDock(): void {
    const dockBaseGeo = new THREE.BoxGeometry(2.45, 0.1, 2.15);
    const dockBase = new THREE.Mesh(dockBaseGeo, this.materials.darkMetal);
    dockBase.position.set(0, 0.05, 0.05);
    dockBase.castShadow = true;
    dockBase.receiveShadow = true;
    this.root.add(dockBase);
    this.disposables.push(dockBaseGeo);

    // Angled back cradle ribs supporting the raised calculator
    const ribGeo = new THREE.BoxGeometry(0.18, 1.35, 0.55);
    for (const x of [-0.72, 0.72]) {
      const rib = new THREE.Mesh(ribGeo, this.materials.brushedMetal);
      rib.position.set(x, 0.7, -0.45);
      rib.rotation.x = 0.42;
      rib.castShadow = true;
      rib.receiveShadow = true;
      this.root.add(rib);
    }
    this.disposables.push(ribGeo);

    // Braided debug USB-C cable from top of calculator to back of desk
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.85, -0.95),
      new THREE.Vector3(0.08, 1.35, -1.55),
      new THREE.Vector3(0.32, 0.35, -2.05),
      new THREE.Vector3(0.58, 0.04, -2.65),
    ]);
    const cableGeo = new THREE.TubeGeometry(curve, 20, 0.032, 8, false);
    const cable = new THREE.Mesh(cableGeo, this.materials.darkMetal);
    cable.castShadow = true;
    this.root.add(cable);
    this.disposables.push(cableGeo);
  }

  private buildBodyAndKeys(): void {
    // Raise and tilt the calculator so all 5 key rows sit cleanly above the dock!
    this.bodyTiltGroup.position.set(0, 1.15, 0.02);
    this.bodyTiltGroup.rotation.x = -0.82;
    this.root.add(this.bodyTiltGroup);

    // Extruded beveled chassis: depth 0.24 + 2 * bevelThickness(0.045) = 0.33 total.
    // After chassisGeo.center(), front face sits at z = +0.165.
    const bodyW = 2.16;
    const bodyH = 2.98;
    const bodyDepth = 0.24;
    const chassisFrontZ = bodyDepth * 0.5 + 0.045; // +0.165
    const shape = createRoundedRectShape(bodyW, bodyH, 0.14);
    const chassisGeo = new THREE.ExtrudeGeometry(shape, {
      depth: bodyDepth,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.045,
      bevelSegments: 3,
      curveSegments: 8,
    });
    chassisGeo.center();
    const chassis = new THREE.Mesh(chassisGeo, this.materials.calcShell);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.bodyTiltGroup.add(chassis);
    this.disposables.push(chassisGeo);

    // Brushed aluminum trim frame: back embedded at +0.150, front cleanly proud at +0.190 (zero z-fighting!)
    const trimGeo = new THREE.BoxGeometry(1.94, 2.74, 0.04);
    const trim = new THREE.Mesh(trimGeo, this.materials.brushedMetal);
    trim.position.set(0, 0, chassisFrontZ + 0.005); // center 0.170 => front 0.190
    trim.receiveShadow = true;
    this.bodyTiltGroup.add(trim);
    this.disposables.push(trimGeo);
    const trimFrontZ = chassisFrontZ + 0.025; // +0.190

    // Upper Screen Bezel: front at +0.222
    const bezelGeo = new THREE.BoxGeometry(1.84, 0.86, 0.04);
    const bezel = new THREE.Mesh(bezelGeo, this.materials.calcBezel);
    bezel.position.set(0, 0.88, trimFrontZ + 0.012);
    this.bodyTiltGroup.add(bezel);
    this.disposables.push(bezelGeo);
    const bezelFrontZ = trimFrontZ + 0.032; // +0.222

    // OLED Display Plane: cleanly in front of bezel (+0.232)
    const screenGeo = new THREE.PlaneGeometry(1.68, 0.72);
    const screenMesh = new THREE.Mesh(screenGeo, this.screenMaterial);
    screenMesh.name = 'CalculatorScreen';
    screenMesh.position.set(0, 0.88, bezelFrontZ + 0.01);
    this.bodyTiltGroup.add(screenMesh);
    this.disposables.push(screenGeo);

    // Glass Screen Cover: cleanly in front of OLED (+0.242)
    const glassGeo = new THREE.PlaneGeometry(1.74, 0.76);
    const glassMesh = new THREE.Mesh(glassGeo, this.materials.glassCover);
    glassMesh.position.set(0, 0.88, bezelFrontZ + 0.02);
    this.bodyTiltGroup.add(glassMesh);
    this.disposables.push(glassGeo);

    // Status LED indicator
    const ledGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.024, 16);
    ledGeo.rotateX(Math.PI / 2);
    const led = new THREE.Mesh(ledGeo, this.statusLedMat);
    led.position.set(0.76, 1.38, trimFrontZ + 0.008);
    this.bodyTiltGroup.add(led);
    this.disposables.push(ledGeo);

    // Recessed Keypad Tray: front at +0.218
    const trayGeo = new THREE.BoxGeometry(1.84, 1.72, 0.04);
    const tray = new THREE.Mesh(trayGeo, this.materials.darkMetal);
    tray.position.set(0, -0.45, trimFrontZ + 0.008);
    tray.receiveShadow = true;
    this.bodyTiltGroup.add(tray);
    this.disposables.push(trayGeo);

    // 20 Physical Keycaps
    const keyGeo = new THREE.BoxGeometry(0.37, 0.27, 0.11);
    const topGeo = new THREE.PlaneGeometry(0.33, 0.23);
    this.disposables.push(keyGeo, topGeo);

    const startX = -0.645;
    const startY = 0.22;
    const stepX = 0.43;
    const stepY = 0.335;
    const baseZ = trimFrontZ + 0.095;

    for (const spec of KEY_LAYOUT) {
      const palette = ROLE_COLORS[spec.role];
      const topTex = createKeycapTexture(spec.label, palette.bg, palette.fg, spec.subLabel);
      const topMat = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.74,
        metalness: 0.02,
      });
      const sideMat = new THREE.MeshStandardMaterial({
        color: palette.side,
        roughness: 0.48,
        metalness: 0.08,
      });
      this.disposables.push(topTex, topMat, sideMat);

      const keyGroup = new THREE.Group();
      keyGroup.position.set(startX + spec.col * stepX, startY - spec.row * stepY, baseZ);

      const capMesh = new THREE.Mesh(keyGeo, sideMat);
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      capMesh.userData.calcKeyId = spec.id;
      keyGroup.add(capMesh);

      const topMesh = new THREE.Mesh(topGeo, topMat);
      topMesh.position.set(0, 0, 0.056);
      topMesh.userData.calcKeyId = spec.id;
      keyGroup.add(topMesh);

      this.bodyTiltGroup.add(keyGroup);
      this.interactiveMeshes.push(capMesh, topMesh);

      this.keys.set(spec.id, {
        id: spec.id,
        group: keyGroup,
        capMesh,
        topMaterial: topMat,
        sideMaterial: sideMat,
        baseY: baseZ,
        pressAmount: 0,
        hovered: false,
      });
    }
  }

  pressKeyVisual(keyId: CalcKeyId): void {
    const key = this.keys.get(keyId);
    if (!key) return;
    key.pressAmount = 1;
  }

  setHoveredKey(keyId: CalcKeyId | null): void {
    for (const [id, kv] of this.keys) {
      const nextHover = id === keyId;
      if (kv.hovered === nextHover) continue;
      kv.hovered = nextHover;
      kv.topMaterial.emissive.set(nextHover ? '#ffffff' : '#000000');
      kv.topMaterial.emissiveIntensity = nextHover ? 0.18 : 0;
    }
  }

  setVerdict(verdict: 'idle' | 'approved' | 'rejected'): void {
    this.deviceVerdict = verdict;
    if (verdict === 'approved') {
      this.statusLedMat.color.set('#38d38a');
      this.statusLedMat.emissive.set('#38d38a');
    } else if (verdict === 'rejected') {
      this.statusLedMat.color.set('#ef4444');
      this.statusLedMat.emissive.set('#ef4444');
    } else {
      this.statusLedMat.color.set('#f5ba49');
      this.statusLedMat.emissive.set('#f5ba49');
    }
  }

  setScreenState(state: CalcScreenState): void {
    this.lastScreen = state;
    this.renderScreen(state);
    this.screenMaterial.emissive.set(state.isError ? '#ff7c70' : '#d7fff0');
    if (this.deviceVerdict === 'idle') {
      const ledColor = state.isError ? '#ef4444' : '#f5ba49';
      this.statusLedMat.color.set(ledColor);
      this.statusLedMat.emissive.set(ledColor);
    }
  }

  private renderScreen(state: CalcScreenState): void {
    const ctx = this.screenCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.screenCanvas.width;
    const h = this.screenCanvas.height;

    // Deep OLED background
    ctx.fillStyle = state.isError ? '#220f12' : '#0c1917';
    ctx.fillRect(0, 0, w, h);

    // Subtle scanlines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }

    // Header strip
    ctx.fillStyle = state.isError ? '#fca5a5' : '#6ee7b7';
    ctx.font = '700 20px "Consolas", "Microsoft JhengHei", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CALC-OS', 22, 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = state.isError ? '#f87171' : '#93c5fd';
    ctx.fillText(state.statusTag, w - 22, 34);

    // Divider line
    ctx.strokeStyle = state.isError ? 'rgba(248, 113, 113, 0.3)' : 'rgba(110, 231, 183, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 50);
    ctx.lineTo(w - 20, 50);
    ctx.stroke();

    // Expression line
    ctx.textAlign = 'right';
    ctx.fillStyle = state.isError ? '#fca5a5' : '#a7f3d0';
    ctx.font = '600 28px "Consolas", monospace';
    ctx.fillText(state.expression || 'READY', w - 24, 102, w - 48);

    // Main Output
    ctx.fillStyle = state.isError ? '#ff6b6b' : '#ecfdf5';
    const len = state.display.length;
    const fontSize = len > 13 ? 40 : len > 9 ? 54 : 74;
    ctx.font = `800 ${fontSize}px "Consolas", monospace`;
    ctx.fillText(state.display, w - 24, 204, w - 44);

    this.screenTexture.needsUpdate = true;
  }

  update(delta: number, reducedMotion: boolean): void {
    this.elapsed += delta;
    for (const kv of this.keys.values()) {
      if (kv.pressAmount > 0) {
        kv.pressAmount = reducedMotion ? 0 : Math.max(0, kv.pressAmount - delta * 7.5);
      }
      kv.group.position.z = kv.baseY - kv.pressAmount * 0.052;
    }

    // Subtle LED pulse when idle
    if (!reducedMotion) {
      const pulse = 1.2 + Math.sin(this.elapsed * 3.5) * 0.4;
      this.statusLedMat.emissiveIntensity = pulse;
    } else {
      this.statusLedMat.emissiveIntensity = 1.3;
    }
  }

  stabilizeVisuals(): void {
    for (const kv of this.keys.values()) {
      kv.pressAmount = 0;
      kv.group.position.z = kv.baseY;
    }
    this.statusLedMat.emissiveIntensity = 1.3;
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
  }
}
