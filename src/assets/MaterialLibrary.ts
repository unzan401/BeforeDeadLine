import * as THREE from 'three';
import {
  createBrushedMetalTexture,
  createDeskMatTexture,
  createMugLabelTexture,
  createWoodTexture,
} from './ProceduralTextures';

export class MaterialLibrary {
  readonly woodDesk: THREE.MeshStandardMaterial;
  readonly deskMat: THREE.MeshStandardMaterial;
  readonly calcShell: THREE.MeshStandardMaterial;
  readonly calcBezel: THREE.MeshStandardMaterial;
  readonly brushedMetal: THREE.MeshStandardMaterial;
  readonly darkMetal: THREE.MeshStandardMaterial;
  readonly brassAccent: THREE.MeshStandardMaterial;
  readonly glassCover: THREE.MeshPhysicalMaterial;
  readonly ceramicMug: THREE.MeshStandardMaterial;
  readonly coffeeLiquid: THREE.MeshStandardMaterial;
  readonly stampGreenBody: THREE.MeshStandardMaterial;
  readonly stampRedBody: THREE.MeshStandardMaterial;
  readonly stampHandleWood: THREE.MeshStandardMaterial;
  readonly wallMat: THREE.MeshStandardMaterial;

  private readonly textures: THREE.Texture[] = [];

  constructor() {
    const woodTex = createWoodTexture();
    const matTex = createDeskMatTexture();
    const metalTex = createBrushedMetalTexture();
    const mugTex = createMugLabelTexture();
    this.textures.push(woodTex, matTex, metalTex, mugTex);

    this.woodDesk = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.62,
      metalness: 0.04,
    });

    this.deskMat = new THREE.MeshStandardMaterial({
      map: matTex,
      roughness: 0.86,
      metalness: 0.03,
    });

    this.calcShell = new THREE.MeshStandardMaterial({
      color: '#cfd4dc',
      roughness: 0.44,
      metalness: 0.12,
    });

    this.calcBezel = new THREE.MeshStandardMaterial({
      color: '#191e26',
      roughness: 0.34,
      metalness: 0.25,
    });

    this.brushedMetal = new THREE.MeshStandardMaterial({
      map: metalTex,
      color: '#b4bcc6',
      roughness: 0.32,
      metalness: 0.82,
    });

    this.darkMetal = new THREE.MeshStandardMaterial({
      color: '#222730',
      roughness: 0.42,
      metalness: 0.72,
    });

    this.brassAccent = new THREE.MeshStandardMaterial({
      color: '#d4a34f',
      roughness: 0.28,
      metalness: 0.88,
    });

    this.glassCover = new THREE.MeshPhysicalMaterial({
      color: '#d9f2ea',
      transparent: true,
      opacity: 0.13,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    });

    this.ceramicMug = new THREE.MeshStandardMaterial({
      map: mugTex,
      roughness: 0.24,
      metalness: 0.05,
    });

    this.coffeeLiquid = new THREE.MeshStandardMaterial({
      color: '#24140c',
      roughness: 0.12,
      metalness: 0.05,
    });

    this.stampGreenBody = new THREE.MeshStandardMaterial({
      color: '#228753',
      roughness: 0.42,
      metalness: 0.15,
    });

    this.stampRedBody = new THREE.MeshStandardMaterial({
      color: '#b9382e',
      roughness: 0.42,
      metalness: 0.15,
    });

    this.stampHandleWood = new THREE.MeshStandardMaterial({
      color: '#7f4d2d',
      roughness: 0.5,
      metalness: 0.04,
    });

    this.wallMat = new THREE.MeshStandardMaterial({
      color: '#181e27',
      roughness: 0.88,
      metalness: 0.05,
    });
  }

  dispose(): void {
    this.woodDesk.dispose();
    this.deskMat.dispose();
    this.calcShell.dispose();
    this.calcBezel.dispose();
    this.brushedMetal.dispose();
    this.darkMetal.dispose();
    this.brassAccent.dispose();
    this.glassCover.dispose();
    this.ceramicMug.dispose();
    this.coffeeLiquid.dispose();
    this.stampGreenBody.dispose();
    this.stampRedBody.dispose();
    this.stampHandleWood.dispose();
    this.wallMat.dispose();
    for (const tex of this.textures) tex.dispose();
  }
}
