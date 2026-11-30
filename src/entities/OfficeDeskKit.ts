import * as THREE from 'three';
import type { MaterialLibrary } from '../assets/MaterialLibrary';
import {
  createStickyNoteTexture,
  renderDossierCanvas,
  type DossierRenderState,
} from '../assets/ProceduralTextures';
import { easeInQuad, easeOutBack, easeOutCubic, type TweenManager } from '../game/FeelSystem';

interface ParticleSlot {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

export class OfficeDeskKit {
  readonly root = new THREE.Group();
  readonly lampLight: THREE.SpotLight;

  private readonly dossierCanvas: HTMLCanvasElement;
  private readonly dossierTexture: THREE.CanvasTexture;
  private readonly dossierGroup = new THREE.Group();

  private readonly greenStampGroup = new THREE.Group();
  private readonly redStampGroup = new THREE.Group();
  private readonly greenStampHome = new THREE.Vector3(1.85, 0.07, 0.35);
  private readonly redStampHome = new THREE.Vector3(2.45, 0.07, 0.55);

  private readonly citationSlipGroup = new THREE.Group();
  private readonly steamParticles: ParticleSlot[] = [];
  private readonly burstParticles: ParticleSlot[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private dossierState: DossierRenderState = {
    sprintTitle: 'SPRINT 01',
    buildVersion: 'Build v0.1',
    specCount: 4,
    stamp: null,
  };

  constructor(private readonly materials: MaterialLibrary) {
    this.root.name = 'OfficeDeskKit';

    // Dossier dynamic texture
    this.dossierCanvas = document.createElement('canvas');
    this.dossierCanvas.width = 512;
    this.dossierCanvas.height = 640;
    this.dossierTexture = new THREE.CanvasTexture(this.dossierCanvas);
    this.dossierTexture.colorSpace = THREE.SRGBColorSpace;
    this.dossierTexture.anisotropy = 4;
    this.disposables.push(this.dossierTexture);

    this.lampLight = new THREE.SpotLight('#ffdfb0', 14, 16, Math.PI * 0.34, 0.6, 1.2);
    this.buildDeskAndRoom();
    this.buildDeskLamp();
    this.buildCoffeeMug();
    this.buildStickyNotes();
    this.buildDossierAndStamps();
    this.buildParticlePools();
    this.updateDossier(this.dossierState);
  }

  private buildDeskAndRoom(): void {
    // Desk surface
    const deskGeo = new THREE.BoxGeometry(10.5, 0.24, 5.6);
    const desk = new THREE.Mesh(deskGeo, this.materials.woodDesk);
    desk.position.set(0, -0.12, 0.2);
    desk.receiveShadow = true;
    this.root.add(desk);
    this.disposables.push(deskGeo);

    // Stitched leather desk mat
    const matGeo = new THREE.BoxGeometry(5.6, 0.02, 3.2);
    const deskMat = new THREE.Mesh(matGeo, this.materials.deskMat);
    deskMat.position.set(0, 0.01, 0.25);
    deskMat.receiveShadow = true;
    this.root.add(deskMat);
    this.disposables.push(matGeo);

    // Background office cubicle partition wall + aluminum rail
    const wallGeo = new THREE.BoxGeometry(14, 5.4, 0.2);
    const wall = new THREE.Mesh(wallGeo, this.materials.wallMat);
    wall.position.set(0, 2.3, -2.65);
    wall.receiveShadow = true;
    this.root.add(wall);
    this.disposables.push(wallGeo);

    const railGeo = new THREE.BoxGeometry(14, 0.14, 0.24);
    const rail = new THREE.Mesh(railGeo, this.materials.brushedMetal);
    rail.position.set(0, 1.55, -2.62);
    this.root.add(rail);
    this.disposables.push(railGeo);

    // Monitor corner stand & glowing edge in background right
    const standGeo = new THREE.BoxGeometry(0.28, 1.25, 0.14);
    const monitorFrameGeo = new THREE.BoxGeometry(2.8, 1.65, 0.08);
    const monitorScreenGeo = new THREE.PlaneGeometry(2.6, 1.45);
    const monitorScreenMat = new THREE.MeshStandardMaterial({
      color: '#101b27',
      emissive: new THREE.Color('#19364f'),
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    this.disposables.push(standGeo, monitorFrameGeo, monitorScreenGeo, monitorScreenMat);

    const monitorGroup = new THREE.Group();
    monitorGroup.position.set(2.35, 0.0, -1.75);
    monitorGroup.rotation.y = -0.35;
    const stand = new THREE.Mesh(standGeo, this.materials.darkMetal);
    stand.position.set(0, 0.62, 0);
    stand.castShadow = true;
    const frame = new THREE.Mesh(monitorFrameGeo, this.materials.darkMetal);
    frame.position.set(0, 1.38, 0.06);
    frame.castShadow = true;
    const screen = new THREE.Mesh(monitorScreenGeo, monitorScreenMat);
    screen.position.set(0, 1.38, 0.105);
    monitorGroup.add(stand, frame, screen);
    this.root.add(monitorGroup);
  }

  private buildDeskLamp(): void {
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-2.55, 0, -1.35);
    lampGroup.rotation.y = 0.55;

    const baseGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.08, 24);
    const lowerArmGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.35, 12);
    const upperArmGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.15, 12);
    const shadeGeo = new THREE.ConeGeometry(0.32, 0.45, 24, 1, true);
    const bulbGeo = new THREE.SphereGeometry(0.11, 16, 12);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#fff3d6',
      emissive: new THREE.Color('#ffcf86'),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this.disposables.push(baseGeo, lowerArmGeo, upperArmGeo, shadeGeo, bulbGeo, bulbMat);

    const base = new THREE.Mesh(baseGeo, this.materials.darkMetal);
    base.position.y = 0.04;
    base.castShadow = true;
    base.receiveShadow = true;

    const lowerArm = new THREE.Mesh(lowerArmGeo, this.materials.brushedMetal);
    lowerArm.position.set(0, 0.72, -0.08);
    lowerArm.rotation.x = -0.22;
    lowerArm.castShadow = true;

    const upperArm = new THREE.Mesh(upperArmGeo, this.materials.brushedMetal);
    upperArm.position.set(0, 1.56, 0.28);
    upperArm.rotation.x = 0.85;
    upperArm.castShadow = true;

    const shade = new THREE.Mesh(shadeGeo, this.materials.brassAccent);
    shade.position.set(0, 1.84, 0.78);
    shade.rotation.x = -0.58;
    shade.castShadow = true;

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(0, 1.72, 0.84);

    lampGroup.add(base, lowerArm, upperArm, shade, bulb);
    this.root.add(lampGroup);

    // SpotLight positioned near lamp bulb aiming at the calculator
    this.lampLight.position.set(-1.65, 2.55, -0.45);
    this.lampLight.target.position.set(0.15, 0.2, 0.2);
    this.lampLight.castShadow = true;
    this.lampLight.shadow.mapSize.set(1024, 1024);
    this.lampLight.shadow.bias = -0.0004;
    this.lampLight.shadow.normalBias = 0.025;
    this.lampLight.shadow.camera.near = 0.6;
    this.lampLight.shadow.camera.far = 10;
    this.root.add(this.lampLight, this.lampLight.target);
  }

  private buildCoffeeMug(): void {
    const mugGroup = new THREE.Group();
    mugGroup.position.set(2.15, 0, -0.72);
    mugGroup.rotation.y = -0.55;

    const bodyGeo = new THREE.CylinderGeometry(0.22, 0.2, 0.46, 24);
    const liquidGeo = new THREE.CircleGeometry(0.19, 20);
    const handleGeo = new THREE.TorusGeometry(0.12, 0.028, 10, 20, Math.PI);
    this.disposables.push(bodyGeo, liquidGeo, handleGeo);

    const body = new THREE.Mesh(bodyGeo, this.materials.ceramicMug);
    body.position.y = 0.23;
    body.castShadow = true;
    body.receiveShadow = true;

    const liquid = new THREE.Mesh(liquidGeo, this.materials.coffeeLiquid);
    liquid.rotation.x = -Math.PI / 2;
    liquid.position.y = 0.445;

    const handle = new THREE.Mesh(handleGeo, this.materials.ceramicMug);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.21, 0.24, 0);
    handle.castShadow = true;

    mugGroup.add(body, liquid, handle);
    this.root.add(mugGroup);
  }

  private buildStickyNotes(): void {
    const noteGeo = new THREE.PlaneGeometry(0.62, 0.62);
    const noteTex1 = createStickyNoteTexture('#f7e479', ['PM 規格書:', '1+1 = 2 !!', '沒寫的不做'], '#d94f35');
    const noteTex2 = createStickyNoteTexture('#a7f3d0', ['RD 備忘:', '問就是 NaN', '別問我為什麼'], '#047857');
    const mat1 = new THREE.MeshStandardMaterial({ map: noteTex1, roughness: 0.78 });
    const mat2 = new THREE.MeshStandardMaterial({ map: noteTex2, roughness: 0.78 });
    this.disposables.push(noteGeo, noteTex1, noteTex2, mat1, mat2);

    const n1 = new THREE.Mesh(noteGeo, mat1);
    n1.position.set(-1.55, 1.85, -2.52);
    n1.rotation.z = 0.08;

    const n2 = new THREE.Mesh(noteGeo, mat2);
    n2.position.set(-0.82, 1.78, -2.52);
    n2.rotation.z = -0.07;

    this.root.add(n1, n2);
  }

  private buildDossierAndStamps(): void {
    // Physical paper dossier sitting on left side of desk mat
    const boardGeo = new THREE.BoxGeometry(1.55, 0.028, 1.92);
    const paperGeo = new THREE.PlaneGeometry(1.42, 1.78);
    const clipGeo = new THREE.BoxGeometry(0.48, 0.06, 0.14);
    const paperMat = new THREE.MeshStandardMaterial({
      map: this.dossierTexture,
      roughness: 0.85,
      metalness: 0.02,
    });
    this.disposables.push(boardGeo, paperGeo, clipGeo, paperMat);

    const board = new THREE.Mesh(boardGeo, this.materials.darkMetal);
    board.castShadow = true;
    board.receiveShadow = true;

    const paper = new THREE.Mesh(paperGeo, paperMat);
    paper.rotation.x = -Math.PI / 2;
    paper.position.y = 0.016;
    paper.receiveShadow = true;

    const clip = new THREE.Mesh(clipGeo, this.materials.brushedMetal);
    clip.position.set(0, 0.04, -0.84);
    clip.castShadow = true;

    this.dossierGroup.add(board, paper, clip);
    this.dossierGroup.position.set(-1.92, 0.028, 0.35);
    this.dossierGroup.rotation.y = 0.16;
    this.root.add(this.dossierGroup);

    // Physical Rubber Stamps on right side
    const buildStamp = (bodyMat: THREE.MeshStandardMaterial): THREE.Group => {
      const g = new THREE.Group();
      const padGeo = new THREE.BoxGeometry(0.48, 0.08, 0.24);
      const neckGeo = new THREE.CylinderGeometry(0.055, 0.08, 0.16, 16);
      const knobGeo = new THREE.SphereGeometry(0.11, 16, 12);
      this.disposables.push(padGeo, neckGeo, knobGeo);

      const pad = new THREE.Mesh(padGeo, bodyMat);
      pad.position.y = 0.04;
      pad.castShadow = true;
      pad.receiveShadow = true;

      const neck = new THREE.Mesh(neckGeo, this.materials.stampHandleWood);
      neck.position.y = 0.16;
      neck.castShadow = true;

      const knob = new THREE.Mesh(knobGeo, this.materials.stampHandleWood);
      knob.position.y = 0.3;
      knob.scale.set(1, 0.88, 1);
      knob.castShadow = true;

      g.add(pad, neck, knob);
      return g;
    };

    const gStamp = buildStamp(this.materials.stampGreenBody);
    this.greenStampGroup.add(gStamp);
    this.greenStampGroup.position.copy(this.greenStampHome);
    this.greenStampGroup.rotation.y = -0.18;

    const rStamp = buildStamp(this.materials.stampRedBody);
    this.redStampGroup.add(rStamp);
    this.redStampGroup.position.copy(this.redStampHome);
    this.redStampGroup.rotation.y = -0.25;

    // Ink pads beneath stamps
    const inkPadGeo = new THREE.BoxGeometry(0.58, 0.045, 0.34);
    this.disposables.push(inkPadGeo);
    const greenInk = new THREE.Mesh(inkPadGeo, this.materials.stampGreenBody);
    greenInk.position.set(this.greenStampHome.x, 0.022, this.greenStampHome.z);
    greenInk.rotation.y = -0.18;
    greenInk.receiveShadow = true;

    const redInk = new THREE.Mesh(inkPadGeo, this.materials.stampRedBody);
    redInk.position.set(this.redStampHome.x, 0.022, this.redStampHome.z);
    redInk.rotation.y = -0.25;
    redInk.receiveShadow = true;

    this.root.add(greenInk, redInk, this.greenStampGroup, this.redStampGroup);

    // HR Citation slip (hidden below desk until triggered)
    const slipGeo = new THREE.BoxGeometry(1.05, 0.014, 0.55);
    const slipMat = new THREE.MeshStandardMaterial({
      color: '#f9d5d3',
      roughness: 0.85,
    });
    this.disposables.push(slipGeo, slipMat);
    const slipMesh = new THREE.Mesh(slipGeo, slipMat);
    slipMesh.castShadow = true;
    this.citationSlipGroup.add(slipMesh);
    this.citationSlipGroup.position.set(-1.55, -0.15, 1.55);
    this.citationSlipGroup.visible = false;
    this.root.add(this.citationSlipGroup);
  }

  private buildParticlePools(): void {
    const steamGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const steamMat = new THREE.MeshBasicMaterial({
      color: '#e5e7eb',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    this.disposables.push(steamGeo, steamMat);

    for (let i = 0; i < 6; i += 1) {
      const m = new THREE.Mesh(steamGeo, steamMat);
      m.position.set(2.15, 0.52 + i * 0.12, -0.72);
      this.root.add(m);
      this.steamParticles.push({
        mesh: m,
        vel: new THREE.Vector3(0, 0.22, 0),
        life: i * 0.35,
        maxLife: 2.1,
        active: true,
      });
    }

    const burstGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
    this.disposables.push(burstGeo);
    for (let i = 0; i < 18; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color: '#38d38a', transparent: true, opacity: 1 });
      this.disposables.push(mat);
      const m = new THREE.Mesh(burstGeo, mat);
      m.visible = false;
      this.root.add(m);
      this.burstParticles.push({
        mesh: m,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.7,
        active: false,
      });
    }
  }

  updateDossier(next: Partial<DossierRenderState>): void {
    this.dossierState = { ...this.dossierState, ...next };
    renderDossierCanvas(this.dossierCanvas, this.dossierState);
    this.dossierTexture.needsUpdate = true;
  }

  playStampSlam(
    kind: 'APPROVED' | 'REJECTED',
    tweens: TweenManager,
    onImpact: () => void,
    onFinished?: () => void,
  ): void {
    const stamp = kind === 'APPROVED' ? this.greenStampGroup : this.redStampGroup;
    const home = kind === 'APPROVED' ? this.greenStampHome : this.redStampHome;
    const target = new THREE.Vector3(-1.82, 0.08, 0.65);

    // Phase 1: Lift & arc over dossier
    tweens.tween(
      0.16,
      (v) => {
        stamp.position.lerpVectors(home, new THREE.Vector3(target.x, 0.75, target.z), v);
        stamp.rotation.z = THREE.MathUtils.lerp(0, 0.18, v);
      },
      easeOutCubic,
      () => {
        // Phase 2: Slam down!
        tweens.tween(
          0.09,
          (v) => {
            stamp.position.y = THREE.MathUtils.lerp(0.75, target.y, v);
            stamp.rotation.z = THREE.MathUtils.lerp(0.18, 0, v);
          },
          easeInQuad,
          () => {
            this.updateDossier({ stamp: kind });
            this.spawnBurst(target, kind === 'APPROVED' ? '#38d38a' : '#ef4444');
            onImpact();

            // Phase 3: Return to ink pad
            tweens.tween(
              0.28,
              (v) => {
                stamp.position.lerpVectors(target, home, v);
                stamp.position.y += Math.sin(v * Math.PI) * 0.32;
              },
              easeOutBack,
              onFinished,
            );
          },
        );
      },
    );
  }

  showCitationSlip(tweens: TweenManager): void {
    this.citationSlipGroup.visible = true;
    this.citationSlipGroup.position.set(-1.55, 0.03, 1.9);
    tweens.tween(
      0.32,
      (v) => {
        this.citationSlipGroup.position.z = THREE.MathUtils.lerp(1.9, 1.25, v);
        this.citationSlipGroup.rotation.y = THREE.MathUtils.lerp(0.15, -0.06, v);
      },
      easeOutBack,
    );
  }

  hideCitationSlip(): void {
    this.citationSlipGroup.visible = false;
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: string): void {
    this.burstParticles.forEach((p, idx) => {
      p.active = true;
      p.life = 0;
      p.maxLife = 0.55 + (idx % 4) * 0.08;
      p.mesh.visible = true;
      p.mesh.position.copy(origin).add(new THREE.Vector3(0, 0.06, 0));
      const angle = (idx / this.burstParticles.length) * Math.PI * 2;
      const speed = 1.1 + (idx % 3) * 0.55;
      p.vel.set(Math.cos(angle) * speed, 1.4 + (idx % 5) * 0.25, Math.sin(angle) * speed);
      (p.mesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
    });
  }

  update(delta: number, reducedMotion: boolean): void {
    // Coffee steam
    for (let i = 0; i < this.steamParticles.length; i += 1) {
      const p = this.steamParticles[i];
      if (reducedMotion) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.visible = true;
      p.life += delta;
      if (p.life >= p.maxLife) p.life = 0;
      const t = p.life / p.maxLife;
      p.mesh.position.set(
        2.15 + Math.sin(t * 6 + i) * 0.04,
        0.48 + t * 0.72,
        -0.72 + Math.cos(t * 5 + i) * 0.03,
      );
      const scale = 0.7 + t * 1.4;
      p.mesh.scale.setScalar(scale);
    }

    // Stamp ink/confetti burst
    for (const p of this.burstParticles) {
      if (!p.active) continue;
      if (reducedMotion) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.life += delta;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 5.4 * delta;
      p.mesh.position.addScaledVector(p.vel, delta);
      p.mesh.rotation.x += 6 * delta;
      p.mesh.rotation.y += 5 * delta;
      const k = 1 - p.life / p.maxLife;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = k;
    }
  }

  stabilizeVisuals(): void {
    for (const p of this.steamParticles) p.mesh.visible = false;
    for (const p of this.burstParticles) {
      p.active = false;
      p.mesh.visible = false;
    }
    this.greenStampGroup.position.copy(this.greenStampHome);
    this.greenStampGroup.rotation.set(0, -0.18, 0);
    this.redStampGroup.position.copy(this.redStampHome);
    this.redStampGroup.rotation.set(0, -0.25, 0);
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
  }
}
