import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to acquire 2D context for procedural texture.');
  return [canvas, ctx];
}

export function createWoodTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#4f3524';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wood grain bands
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.04) * 0.5 + Math.sin(y * 0.13) * 0.3;
    const alpha = 0.04 + Math.max(0, wave) * 0.09;
    ctx.fillStyle = y % 6 === 0 ? `rgba(26, 14, 8, ${alpha})` : `rgba(128, 86, 54, ${alpha * 0.8})`;
    ctx.fillRect(0, y, 512, 2);
  }

  // Fine longitudinal grain streaks
  for (let i = 0; i < 160; i += 1) {
    const x = ((i * 73) % 512);
    const y = ((i * 137) % 512);
    const len = 60 + ((i * 41) % 180);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(24, 13, 7, 0.12)' : 'rgba(155, 108, 72, 0.08)';
    ctx.fillRect(x, y, len, 1.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1.5);
  return texture;
}

export function createDeskMatTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#1b2026';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven grain
  ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
  for (let y = 0; y < 512; y += 4) {
    for (let x = (y % 8 === 0 ? 0 : 2); x < 512; x += 4) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Stitched border around the mat
  ctx.strokeStyle = 'rgba(218, 175, 102, 0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);
  ctx.strokeRect(14, 14, 512 - 28, 512 - 28);
  ctx.setLineDash([]);

  // Subtle corner brand mark
  ctx.fillStyle = 'rgba(218, 175, 102, 0.28)';
  ctx.font = 'bold 14px "Segoe UI", sans-serif';
  ctx.fillText('QA BENCH · SPEC-01', 28, 486);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createBrushedMetalTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#aeb6c0';
  ctx.fillRect(0, 0, 256, 256);

  // Very subtle satin grain without high-frequency 1px moire bands
  for (let y = 0; y < 256; y += 4) {
    const shade = 168 + Math.floor(Math.sin(y * 0.18) * 5);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
    ctx.fillRect(0, y, 256, 4);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createKeycapTexture(
  label: string,
  bgColor: string,
  fgColor: string,
  subLabel?: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle inner keycap dish highlight
  const grad = ctx.createRadialGradient(128, 114, 24, 128, 128, 140);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Top edge highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 232, 232);

  // Main legend
  ctx.fillStyle = fgColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = label.length >= 2 ? 84 : 112;
  ctx.font = `800 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(label, 128, subLabel ? 116 : 128);

  if (subLabel) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '700 32px "Segoe UI", sans-serif';
    ctx.fillText(subLabel, 128, 198);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createStickyNoteTexture(
  bgColor: string,
  lines: string[],
  accentColor = '#c94a38',
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 256);

  // Top adhesive strip
  ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
  ctx.fillRect(0, 0, 256, 32);

  // Header line
  ctx.fillStyle = accentColor;
  ctx.fillRect(18, 44, 220, 4);

  ctx.fillStyle = '#25231f';
  ctx.font = '700 26px "Microsoft JhengHei", "Segoe UI", sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 20, 86 + idx * 42, 216);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createMugLabelTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.fillStyle = '#ede7da';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#20262e';
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillRect(0, 232, 512, 24);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#c84b31';
  ctx.font = '900 44px "Segoe UI", sans-serif';
  ctx.fillText('QA TEARS', 256, 118);

  ctx.fillStyle = '#20262e';
  ctx.font = '700 24px "Segoe UI", sans-serif';
  ctx.fillText('99 LITTLE BUGS IN THE CODE', 256, 166);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export interface DossierRenderState {
  sprintTitle: string;
  buildVersion: string;
  specCount: number;
  stamp?: 'APPROVED' | 'REJECTED' | null;
}

export function renderDossierCanvas(
  canvas: HTMLCanvasElement,
  state: DossierRenderState,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Warm cream engineering paper
  ctx.fillStyle = '#efe9da';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper rule lines
  ctx.strokeStyle = 'rgba(42, 64, 94, 0.14)';
  ctx.lineWidth = 2;
  for (let y = 110; y < h - 40; y += 36) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(w - 32, y);
    ctx.stroke();
  }

  // Red margin line
  ctx.strokeStyle = 'rgba(196, 68, 56, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(54, 80);
  ctx.lineTo(54, h - 24);
  ctx.stroke();

  // Header band
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, w, 82);
  ctx.fillStyle = '#f5ba49';
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.fillText('BEFORE DEADLINE INC.', 28, 36);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '600 18px "Segoe UI", sans-serif';
  ctx.fillText('QA RELEASE SIGN-OFF TICKET', 28, 64);

  // Build metadata
  ctx.fillStyle = '#1f2937';
  ctx.font = '800 26px "Microsoft JhengHei", "Segoe UI", sans-serif';
  ctx.fillText(state.sprintTitle, 68, 134, w - 96);

  ctx.fillStyle = '#374151';
  ctx.font = '700 22px "Consolas", monospace';
  ctx.fillText(`TARGET: ${state.buildVersion}`, 68, 174, w - 96);
  ctx.fillText(`SPEC ITEMS: ${state.specCount} CLAUSES`, 68, 210, w - 96);

  // Checklist placeholder bars
  for (let i = 0; i < Math.min(5, state.specCount); i += 1) {
    const rowY = 250 + i * 38;
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(68, rowY - 18, 20, 20);
    ctx.fillStyle = 'rgba(31, 41, 55, 0.55)';
    ctx.fillRect(102, rowY - 13, 220 + ((i * 53) % 110), 10);
  }

  // Sign-off box
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(68, h - 180, w - 110, 132);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(55, 65, 81, 0.6)';
  ctx.font = '700 16px "Consolas", monospace';
  ctx.fillText('QA STAMP ZONE', 84, h - 154);

  if (state.stamp) {
    ctx.save();
    ctx.translate(w * 0.54, h - 108);
    ctx.rotate(state.stamp === 'APPROVED' ? -0.14 : 0.12);
    const color = state.stamp === 'APPROVED' ? 'rgba(22, 138, 72, 0.88)' : 'rgba(201, 48, 44, 0.9)';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 7;
    ctx.strokeRect(-145, -42, 290, 84);
    ctx.lineWidth = 2;
    ctx.strokeRect(-137, -34, 274, 68);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 40px "Segoe UI", sans-serif';
    ctx.fillText(state.stamp === 'APPROVED' ? 'APPROVED' : 'REJECTED', 0, 2);
    ctx.restore();
  }
}
