import * as THREE from 'three';

export class CameraRig {
  private readonly basePos = new THREE.Vector3(0, 3.05, 3.35);
  private readonly baseTarget = new THREE.Vector3(0, 0.55, 0.05);
  private readonly currentPos = new THREE.Vector3();
  private readonly currentTarget = new THREE.Vector3();

  private pointerX = 0;
  private pointerY = 0;
  private zoomBoost = 0;
  private reducedMotion = false;
  private isMobile = false;

  constructor(private readonly camera: THREE.PerspectiveCamera) {
    this.snapToDesk();
  }

  setViewport(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    this.isMobile = width <= 760 || aspect < 0.9;
    if (this.isMobile) {
      // On narrow mobile screens, frame the entire 5-row 3D calculator cleanly
      // between the single-row top bar and the 45vh bottom drawer.
      this.basePos.set(0.18, 4.95, 5.75);
      this.baseTarget.set(0.18, -0.35, 0.35);
      this.camera.fov = 48;
    } else {
      // On desktop, frame the entire raised 5-row calculator + stamps & dossier
      this.basePos.set(-0.08, 3.75, 4.32);
      this.baseTarget.set(-0.08, 0.85, 0.15);
      this.camera.fov = 44;
    }
    this.camera.updateProjectionMatrix();
  }

  setPointerParallax(ndcX: number, ndcY: number): void {
    this.pointerX = THREE.MathUtils.clamp(ndcX, -1, 1);
    this.pointerY = THREE.MathUtils.clamp(ndcY, -1, 1);
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    if (enabled) {
      this.pointerX = 0;
      this.pointerY = 0;
      this.zoomBoost = 0;
      this.snapToDesk();
    }
  }

  pulseZoom(amount = 0.16): void {
    if (this.reducedMotion) return;
    this.zoomBoost = Math.max(this.zoomBoost, amount);
  }

  snapToDesk(): void {
    this.currentPos.copy(this.basePos);
    this.currentTarget.copy(this.baseTarget);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  update(delta: number): void {
    const parallaxScale = this.reducedMotion ? 0 : this.isMobile ? 0.04 : 0.09;
    this.zoomBoost = Math.max(0, this.zoomBoost - delta * 0.85);

    const desiredPos = new THREE.Vector3(
      this.basePos.x + this.pointerX * parallaxScale,
      this.basePos.y + this.pointerY * parallaxScale * 0.6 - this.zoomBoost * 0.25,
      this.basePos.z - this.zoomBoost,
    );
    const desiredTarget = new THREE.Vector3(
      this.baseTarget.x + this.pointerX * parallaxScale * 0.35,
      this.baseTarget.y + this.pointerY * parallaxScale * 0.25,
      this.baseTarget.z,
    );

    const alpha = this.reducedMotion ? 1 : 1 - Math.exp(-8 * delta);
    this.currentPos.lerp(desiredPos, alpha);
    this.currentTarget.lerp(desiredTarget, alpha);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }
}
