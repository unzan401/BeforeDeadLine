import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MaterialLibrary } from '../assets/MaterialLibrary';
import { Loop } from '../core/Loop';
import { createRenderer, resizeRenderer } from '../core/Renderer';
import { OfficeDeskKit } from '../entities/OfficeDeskKit';
import { AudioSystem } from '../systems/AudioSystem';
import { CameraRig } from '../systems/CameraRig';
import { DebugTools, type DebugTuning } from '../systems/DebugTools';
import { Hud, type TapeRecord } from '../systems/Hud';
import { CalculatorAppView } from '../ui/CalculatorAppView';
import { MinesweeperAppView } from '../ui/MinesweeperAppView';
import { createSeededRandom } from '../utils/random';
import { ShakeRig, TweenManager } from './FeelSystem';
import type { BuildDefinition, CalcInstance, CalcKeyId, LevelDefinition } from './levels';
import { MINESWEEPER_ENGINES, type MineActionResult, type MineInstance } from './minesweeperLevels';
import { PRODUCTS, type ProductDefinition } from './products';

type GamePhase = 'title' | 'playing' | 'stamping' | 'level-clear' | 'gameover' | 'victory';

const MAX_KPI = 3;

const KEYBOARD_MAP: Record<string, CalcKeyId> = {
  '0': '0',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '.': 'DOT',
  '+': 'ADD',
  '-': 'SUB',
  '*': 'MUL',
  x: 'MUL',
  X: 'MUL',
  '/': 'DIV',
  Enter: 'EQ',
  '=': 'EQ',
  Backspace: 'BACK',
  c: 'C',
  C: 'C',
  Escape: 'C',
  '%': 'PCT',
};

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(44, 1, 0.1, 40);
  private readonly materials = new MaterialLibrary();
  private readonly deskKit = new OfficeDeskKit(this.materials);
  private readonly audio = new AudioSystem();
  private readonly cameraRig = new CameraRig(this.camera);
  private readonly tweens = new TweenManager();
  private readonly shakeRig = new ShakeRig();
  private readonly hud: Hud;
  private readonly deviceStage: HTMLElement;
  private calcApp: CalculatorAppView | null = null;
  private mineApp: MinesweeperAppView | null = null;
  private readonly debugTools: DebugTools;
  private readonly loop: Loop;

  private readonly envRenderTarget: THREE.WebGLRenderTarget;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly tuning: DebugTuning = {
    lampIntensity: 14,
    exposure: 1.06,
    maxDpr: 2,
  };

  private rng = createSeededRandom(42);
  private frame = 0;
  private phase: GamePhase = 'title';
  private currentProduct: ProductDefinition = PRODUCTS[0];
  private levelIndex = 0;
  private buildIndex = 0;
  private kpi = MAX_KPI;
  private levelElapsed = 0;
  private timeRemaining = 120;
  private levelCaughtCount = 0;
  private totalRejects = 0;
  private totalMistakes = 0;
  private hitstopRemaining = 0;
  private pausedForScreenshot = false;
  private reducedMotion = false;

  private activeCalc: CalcInstance | null = null;
  private activeMine: MineInstance | null = null;
  private activeTape: TapeRecord[] = [];
  private pendingExprStart = '';
  private pendingTransitionTimer: number | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = createRenderer(canvas);
    this.renderer.toneMappingExposure = this.tuning.exposure;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.hud = new Hud({
      onStartLevel: (productId, idx) => this.startProductLevel(productId, idx, true),
      onApprove: () => this.handleApprove(),
      onReject: (failedIds) => this.handleReject(failedIds),
      onNextLevel: () => this.startProductLevel(this.currentProduct.id, this.levelIndex + 1, false),
      onRetryLevel: () => this.startProductLevel(this.currentProduct.id, this.levelIndex, false),
      onRestartAll: () => this.startProductLevel(this.currentProduct.id, 0, true),
      onOpenMenu: () => this.returnToTitle(),
      onClearTape: () => {
        this.activeTape = [];
        this.hud.updateTape(this.activeTape);
      },
    });

    const deviceStage = document.querySelector<HTMLElement>('#device-stage');
    if (!deviceStage) throw new Error('Missing #device-stage element.');
    this.deviceStage = deviceStage;
    this.mountProductView();

    this.debugTools = new DebugTools(this.tuning, () => {
      this.deskKit.lampLight.intensity = this.tuning.lampIntensity;
      this.renderer.toneMappingExposure = this.tuning.exposure;
      this.handleResize();
    });

    this.setupScene();
    this.handleResize();
    this.bindInputEvents();

    this.loop = new Loop(
      (delta) => this.update(delta),
      () => this.render(),
    );

    this.installTestHooks();
    this.returnToTitle();
    this.publishDiagnostics();
  }

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    this.loop.stop();
    this.clearPendingTransition();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    this.audio.dispose();
    this.debugTools.dispose();
    this.deskKit.dispose();
    this.materials.dispose();
    this.envRenderTarget.dispose();
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
    window.__THREE_GAME_DIAGNOSTICS__ = undefined;
    window.__THREE_GAME_TEST_HOOKS__ = undefined;
  }

  private setupScene(): void {
    this.scene.background = new THREE.Color('#0e1319');
    this.scene.fog = new THREE.Fog('#0e1319', 7.5, 16);

    const hemi = new THREE.HemisphereLight('#c8dcf2', '#2b2019', 0.85);
    this.scene.add(hemi);

    const monitorFill = new THREE.PointLight('#4c8fd6', 4.5, 9, 1.5);
    monitorFill.position.set(2.3, 1.5, -1.2);
    this.scene.add(monitorFill);

    const rim = new THREE.DirectionalLight('#93c5fd', 0.9);
    rim.position.set(1.5, 3.2, -3.0);
    this.scene.add(rim);

    // Pure atmospheric 3D QA desk
    this.scene.add(this.deskKit.root);
  }

  private bindInputEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.onPointerMove);
  }

  private readonly handleResize = (): void => {
    resizeRenderer(this.renderer, this.camera, this.tuning.maxDpr);
    this.cameraRig.setViewport(this.canvas.clientWidth, this.canvas.clientHeight);
    this.cameraRig.snapToDesk();
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    this.cameraRig.setPointerParallax(ndcX, ndcY);
  };

  private mountProductView(): void {
    this.calcApp = null;
    this.mineApp = null;
    if (this.currentProduct.id === 'minesweeper') {
      this.mineApp = new MinesweeperAppView(
        this.deviceStage,
        (row, col) => {
          void this.audio.unlock();
          if (this.phase === 'playing' && this.activeMine) {
            this.handleMineAction(this.activeMine.reveal(row, col));
          }
        },
        (row, col) => {
          void this.audio.unlock();
          if (this.phase === 'playing' && this.activeMine) {
            this.handleMineAction(this.activeMine.toggleFlag(row, col));
          }
        },
        () => {
          void this.audio.unlock();
          if (this.phase === 'playing' && this.activeMine) {
            const state = this.activeMine.reset();
            this.mineApp?.renderState(state);
            this.audio.keyClick(1, false);
            this.recordTape('點擊 [🙂] 重置', '新開一局', false);
            this.publishDiagnostics();
          }
        },
      );
    } else {
      this.calcApp = new CalculatorAppView(
        this.deviceStage,
        (key) => {
          void this.audio.unlock();
          if (this.phase === 'playing') {
            this.triggerCalculatorKey(key);
          }
        },
        () => {
          this.hud.handleDeviceInteraction();
        },
      );
    }
  }

  private handleMineAction(res: MineActionResult): void {
    this.mineApp?.applyResult(res);
    this.audio.keyClick(res.isError ? 0 : 2, res.isError);
    this.recordTape(res.tapeExpression, res.tapeOutput, res.isError);
    this.publishDiagnostics();
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing' || this.currentProduct.id !== 'calculator') return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

    const mapped = KEYBOARD_MAP[e.key];
    if (!mapped) return;
    e.preventDefault();
    void this.audio.unlock();
    this.calcApp?.pulseKey(mapped);
    this.triggerCalculatorKey(mapped);
  };

  private triggerCalculatorKey(key: CalcKeyId): void {
    if (!this.activeCalc) return;
    const prevDisplay = this.activeCalc.getState().display;
    const nextState = this.activeCalc.press(key);

    this.calcApp?.setScreenState(nextState);
    const pitchShift = key >= '0' && key <= '9' ? Number(key) * 0.25 : 2.5;
    this.audio.keyClick(pitchShift, nextState.isError);

    if (key === 'C') {
      this.recordTape('按 [C] 清除', nextState.display, nextState.isError);
      this.pendingExprStart = '';
    } else if (key === 'BACK') {
      this.recordTape(`${prevDisplay} [⌫]`, nextState.display, nextState.isError);
    } else if (key === 'SIGN' || key === 'PCT') {
      this.recordTape(`${prevDisplay} [${key === 'SIGN' ? '±' : '%'}]`, nextState.display, nextState.isError);
    } else if (key === 'EQ') {
      const label = nextState.expression || `${this.pendingExprStart} =`;
      this.recordTape(label, nextState.display, nextState.isError);
      this.pendingExprStart = '';
    } else if (nextState.isError) {
      this.recordTape(`輸入 [${key}]`, nextState.display, true);
    } else {
      this.pendingExprStart = nextState.expression || nextState.display;
    }

    this.publishDiagnostics();
  }

  private recordTape(expression: string, output: string, isError: boolean): void {
    this.activeTape.push({ expression, output, isError });
    if (this.activeTape.length > 24) {
      this.activeTape.shift();
    }
    this.hud.updateTape(this.activeTape);
  }

  private getCurrentLevel(): LevelDefinition {
    return this.currentProduct.levels[this.levelIndex];
  }

  private getCurrentBuild(): BuildDefinition {
    return this.getCurrentLevel().builds[this.buildIndex];
  }

  private returnToTitle(): void {
    this.clearPendingTransition();
    this.phase = 'title';
    this.deskKit.hideCitationSlip();
    this.loadPreviewBuild(0, 0);
    this.hud.showTitle();
    this.hud.updateStatus(this.kpi, MAX_KPI, this.currentProduct.levels[0].timeLimitSec);
  }

  private startProductLevel(productId: string, levelIdx: number, resetStats: boolean): void {
    const found = PRODUCTS.find((p) => p.id === productId && p.status === 'available');
    if (found) {
      const changed = found.id !== this.currentProduct.id;
      this.currentProduct = found;
      if (changed) this.mountProductView();
    }

    this.clearPendingTransition();
    if (resetStats) {
      this.kpi = MAX_KPI;
      this.totalRejects = 0;
      this.totalMistakes = 0;
    } else if (this.kpi <= 0) {
      this.kpi = MAX_KPI;
    }

    const levels = this.currentProduct.levels;
    this.levelIndex = Math.max(0, Math.min(levels.length - 1, levelIdx));
    this.buildIndex = 0;
    this.levelElapsed = 0;
    this.levelCaughtCount = 0;
    this.timeRemaining = this.getCurrentLevel().timeLimitSec;
    this.deskKit.hideCitationSlip();
    this.loadBuild(this.levelIndex, this.buildIndex);
  }

  private loadPreviewBuild(levelIdx: number, buildIdx: number): void {
    const level = this.currentProduct.levels[levelIdx];
    const build = level.builds[buildIdx];
    if (this.currentProduct.id === 'minesweeper') {
      const factory = MINESWEEPER_ENGINES.get(build.id);
      this.activeMine = factory ? factory() : null;
      this.activeCalc = null;
      if (this.activeMine && this.mineApp) {
        this.mineApp.resetMode();
        this.mineApp.renderState(this.activeMine.getState());
      }
    } else {
      this.activeCalc = build.createCalculator();
      this.activeMine = null;
      this.calcApp?.setScreenState(this.activeCalc.getState());
    }
    this.deskKit.updateDossier({
      sprintTitle: level.sprintName,
      buildVersion: build.version,
      specCount: level.specs.length,
      stamp: null,
    });
  }

  private loadBuild(levelIdx: number, buildIdx: number): void {
    this.levelIndex = levelIdx;
    this.buildIndex = buildIdx;
    const level = this.getCurrentLevel();
    const build = this.getCurrentBuild();

    this.phase = 'playing';
    this.activeTape = [];
    this.pendingExprStart = '';

    if (this.currentProduct.id === 'minesweeper') {
      const factory = MINESWEEPER_ENGINES.get(build.id);
      this.activeMine = factory ? factory() : null;
      this.activeCalc = null;
      if (this.activeMine && this.mineApp) {
        this.mineApp.resetMode();
        this.mineApp.renderState(this.activeMine.getState());
      }
    } else {
      this.activeCalc = build.createCalculator();
      this.activeMine = null;
      this.calcApp?.setScreenState(this.activeCalc.getState());
    }
    this.deskKit.updateDossier({
      sprintTitle: level.sprintName,
      buildVersion: build.version,
      specCount: level.specs.length,
      stamp: null,
    });

    this.hud.showGameplay(this.currentProduct, level, build, this.currentProduct.levels.length);
    this.hud.updateStatus(this.kpi, MAX_KPI, this.timeRemaining);
    this.hud.updateTape(this.activeTape);
    this.publishDiagnostics();
  }

  private handleApprove(): void {
    if (this.phase !== 'playing') return;
    const level = this.getCurrentLevel();
    const build = this.getCurrentBuild();

    if (build.failingSpecIds.length === 0) {
      this.phase = 'stamping';
      this.hud.showStampPopup('APPROVED', level.sprintName, build.version);
      this.triggerImpactFeel(true);
      this.deskKit.playStampSlam('APPROVED', this.tweens, () => {}, () => {});
      this.pendingTransitionTimer = window.setTimeout(() => {
        this.hud.hideStampPopup();
        this.finishCurrentLevel();
      }, 850);
    } else {
      this.issueCitation(
        '誤放行異常版本！',
        `這版其實有 Bug：${build.bugSummary}（已扣除 1 點 KPI）`,
      );
    }
  }

  private handleReject(failedSpecIds: string[]): void {
    if (this.phase !== 'playing') return;
    if (failedSpecIds.length === 0) {
      this.hud.showToast(
        'citation',
        '操作提醒',
        '請先標記異常規格 (✕)',
        '將違反規格的項目點擊兩次標記為 ✕，才能退回給 RD。',
        3400,
      );
      return;
    }

    const level = this.getCurrentLevel();
    const build = this.getCurrentBuild();
    const expected = new Set(build.failingSpecIds);
    const actual = new Set(failedSpecIds);

    if (expected.size === 0) {
      const hint = build.outOfSpecNote ? ` ${build.outOfSpecNote}` : '';
      this.issueCitation(
        '錯殺合規版本！',
        `此版本已完全符合本關規格書！${hint}（已扣除 1 點 KPI）`,
      );
      return;
    }

    const missed: string[] = [];
    const falseBlame: string[] = [];
    for (const id of expected) {
      if (!actual.has(id)) missed.push(id);
    }
    for (const id of actual) {
      if (!expected.has(id)) falseBlame.push(id);
    }

    if (missed.length === 0 && falseBlame.length === 0) {
      this.phase = 'stamping';
      this.levelCaughtCount += 1;
      this.totalRejects += 1;
      this.hud.showStampPopup('REJECTED', level.sprintName, build.version);
      this.triggerImpactFeel(false);
      this.deskKit.playStampSlam('REJECTED', this.tweens, () => {}, () => {});
      this.pendingTransitionTimer = window.setTimeout(() => {
        this.hud.hideStampPopup();
        this.hud.showToast(
          'info',
          '退件成功',
          `已退回 ${build.version}`,
          `精準抓出：${build.bugSummary} — RD 正在火速送出修正版…`,
          4200,
        );
        this.loadBuild(this.levelIndex, this.buildIndex + 1);
      }, 900);
    } else {
      const parts: string[] = [];
      if (falseBlame.length > 0) parts.push(`${falseBlame.join(', ')} 其實符合規格`);
      if (missed.length > 0) parts.push(`尚有 ${missed.length} 項異常規格未標記為 ✕`);
      const extra = build.outOfSpecNote ? `（${build.outOfSpecNote}）` : '';
      this.issueCitation(
        '退件項目不精準！',
        `${parts.join('，且')}。${extra}（已扣除 1 點 KPI）`,
      );
    }
  }

  private issueCitation(title: string, detail: string): void {
    this.kpi = Math.max(0, this.kpi - 1);
    this.totalMistakes += 1;
    this.hud.updateStatus(this.kpi, MAX_KPI, this.timeRemaining);
    this.audio.citationAlert();
    this.shakeRig.addTrauma(0.45);
    this.deskKit.showCitationSlip(this.tweens);

    if (this.kpi <= 0) {
      this.phase = 'gameover';
      this.audio.gameOver();
      this.hud.showGameOver(`${title} ${detail}`);
    } else {
      this.hud.showToast('citation', 'HR 警告單', title, detail, 6500);
    }
    this.publishDiagnostics();
  }

  private triggerImpactFeel(approved: boolean): void {
    this.audio.stampSlam(approved);
    this.shakeRig.addTrauma(approved ? 0.32 : 0.36);
    this.cameraRig.pulseZoom(0.14);
    if (!this.reducedMotion) {
      this.hitstopRemaining = 0.05;
    }
  }

  private finishCurrentLevel(): void {
    const level = this.getCurrentLevel();
    this.audio.levelClear();
    if (this.levelIndex >= this.currentProduct.levels.length - 1) {
      this.phase = 'victory';
      this.hud.showVictory(this.currentProduct, this.totalRejects, this.totalMistakes);
    } else {
      this.phase = 'level-clear';
      this.hud.showLevelClear(level, this.kpi, MAX_KPI, this.levelCaughtCount, this.levelElapsed);
    }
    this.publishDiagnostics();
  }

  private clearPendingTransition(): void {
    if (this.pendingTransitionTimer !== null) {
      window.clearTimeout(this.pendingTransitionTimer);
      this.pendingTransitionTimer = null;
    }
    this.tweens.clear();
  }

  private update(delta: number): void {
    this.frame += 1;
    if (this.pausedForScreenshot) {
      this.publishDiagnostics();
      return;
    }

    resizeRenderer(this.renderer, this.camera, this.tuning.maxDpr);
    this.tweens.update(this.reducedMotion ? 1 : delta);

    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining = Math.max(0, this.hitstopRemaining - delta);
      this.cameraRig.update(delta);
      this.shakeRig.update(delta, this.camera);
      this.publishDiagnostics();
      return;
    }

    if (this.phase === 'playing') {
      this.levelElapsed += delta;
      this.timeRemaining = Math.max(0, this.timeRemaining - delta);
      this.hud.updateStatus(this.kpi, MAX_KPI, this.timeRemaining);
    }

    const animDelta = this.reducedMotion ? 0 : delta;
    this.deskKit.update(animDelta, this.reducedMotion);
    this.cameraRig.update(delta);
    this.shakeRig.update(delta, this.camera);
    this.publishDiagnostics();
  }

  private render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private installTestHooks(): void {
    window.__THREE_GAME_TEST_HOOKS__ = {
      seed: (value: number) => {
        this.rng = createSeededRandom(value);
        void this.rng();
      },
      setState: (name: string) => {
        if (name === 'title') {
          this.returnToTitle();
        } else if (name === 'active-play') {
          this.startProductLevel('calculator', 0, true);
        } else if (name === 'level-2') {
          this.startProductLevel('calculator', 1, true);
        } else if (name === 'level-3') {
          this.startProductLevel('calculator', 2, true);
        } else if (name === 'level-4') {
          this.startProductLevel('calculator', 3, true);
        } else if (name === 'complete') {
          this.startProductLevel('calculator', 0, true);
          this.levelCaughtCount = 1;
          this.phase = 'level-clear';
          this.hud.showLevelClear(this.currentProduct.levels[0], this.kpi, MAX_KPI, 1, 24);
        } else if (name === 'minesweeper-1') {
          this.startProductLevel('minesweeper', 0, true);
        } else if (name === 'victory') {
          this.startProductLevel('calculator', 3, true);
          this.totalRejects = 5;
          this.phase = 'victory';
          this.hud.showVictory(this.currentProduct, 5, 0);
        } else if (name === 'gameover') {
          this.startProductLevel('calculator', 0, true);
          this.kpi = 0;
          this.phase = 'gameover';
          this.hud.updateStatus(0, MAX_KPI, this.timeRemaining);
          this.hud.showGameOver('測試用 Game Over 畫面：放行了帶有 1+1=11 的版本。');
        } else {
          throw new Error(`Unknown test state: ${name}`);
        }
        this.render();
        this.publishDiagnostics();
        return { state: name };
      },
      setPausedForScreenshot: (paused: boolean) => {
        this.pausedForScreenshot = paused;
      },
      setReducedMotion: (enabled: boolean) => {
        this.reducedMotion = enabled;
        this.cameraRig.setReducedMotion(enabled);
        this.shakeRig.setReducedMotion(enabled);
        if (enabled) {
          this.deskKit.stabilizeVisuals();
        }
        this.render();
        this.publishDiagnostics();
      },
      hideDebugUi: (hidden: boolean) => {
        this.debugTools.setHidden(hidden);
      },
    };
  }

  private publishDiagnostics(): void {
    const info = this.renderer.info;
    const screen = this.activeCalc ? this.activeCalc.getState() : { display: '0' };
    const build = this.getCurrentBuild();
    window.__THREE_GAME_DIAGNOSTICS__ = {
      frame: this.frame,
      elapsed: this.levelElapsed,
      level: this.levelIndex + 1,
      buildId: build.id,
      buildVersion: build.version,
      kpi: this.kpi,
      screenDisplay: screen.display,
      complete: this.phase === 'level-clear' || this.phase === 'victory',
      renderer: {
        calls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
      },
      canvas: {
        clientWidth: this.canvas.clientWidth,
        clientHeight: this.canvas.clientHeight,
        width: this.canvas.width,
        height: this.canvas.height,
        dpr: Math.min(window.devicePixelRatio || 1, this.tuning.maxDpr),
      },
    };
  }
}
