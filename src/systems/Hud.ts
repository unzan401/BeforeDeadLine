import type { BuildDefinition, LevelDefinition } from '../game/levels';
import { PRODUCTS, type ProductDefinition } from '../game/products';

export type SpecCheckState = 'none' | 'pass' | 'fail';

export interface TapeRecord {
  expression: string;
  output: string;
  isError: boolean;
}

export interface HudCallbacks {
  onStartLevel: (productId: string, levelIndex: number) => void;
  onApprove: () => void;
  onReject: (failedSpecIds: string[]) => void;
  onNextLevel: () => void;
  onRetryLevel: () => void;
  onRestartAll: () => void;
  onOpenMenu: () => void;
  onClearTape: () => void;
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export class Hud {
  private readonly productEl = this.el('#hud-product');
  private readonly sprintEl = this.el('#hud-sprint');
  private readonly buildEl = this.el('#hud-build');
  private readonly kpiEl = this.el('#hud-kpi');
  private readonly timerEl = this.el('#hud-timer');
  private readonly helpBtn = this.el<HTMLButtonElement>('#btn-help');
  private readonly menuBtn = this.el<HTMLButtonElement>('#btn-menu');

  private readonly workspace = this.el('#qa-workspace');
  private readonly deviceStage = this.el('#device-stage');
  private readonly specSprintTitle = this.el('#spec-sprint-title');
  private readonly specBuildPill = this.el('#spec-build-pill');
  private readonly pmSender = this.el('#pm-sender');
  private readonly pmMessage = this.el('#pm-message');
  private readonly rdMessage = this.el('#rd-message');
  private readonly specList = this.el('#spec-list');
  private readonly verdictHint = this.el('#verdict-hint');
  private readonly approveBtn = this.el<HTMLButtonElement>('#btn-approve');
  private readonly rejectBtn = this.el<HTMLButtonElement>('#btn-reject');
  private readonly rejectLabel = this.el('#btn-reject-label');

  private readonly tapeList = this.el('#tape-list');
  private readonly mobTapeCount = this.el('#mob-tape-count');
  private readonly clearTapeBtn = this.el<HTMLButtonElement>('#btn-clear-tape');

  private readonly stampPopup = this.el('#stamp-popup');
  private readonly stampTicketBuild = this.el('#stamp-ticket-build');
  private readonly stampTicketSprint = this.el('#stamp-ticket-sprint');
  private readonly stampMark = this.el('#stamp-mark');

  private readonly toastBanner = this.el('#toast-banner');
  private readonly toastBadge = this.el('#toast-badge');
  private readonly toastTitle = this.el('#toast-title');
  private readonly toastDetail = this.el('#toast-detail');
  private readonly toastCloseBtn = this.el<HTMLButtonElement>('#btn-toast-close');

  private readonly modalBackdrop = this.el('#modal-backdrop');
  private readonly modalTitle = this.el('#modal-title');
  private readonly modalClear = this.el('#modal-clear');
  private readonly modalGameOver = this.el('#modal-gameover');
  private readonly modalVictory = this.el('#modal-victory');
  private readonly modalHelp = this.el('#modal-help');

  private readonly productListEl = this.el('#product-list');
  private readonly levelSelectRow = this.el('#level-select-row');
  private readonly startGameBtn = this.el<HTMLButtonElement>('#btn-start-game');

  private readonly clearTitle = this.el('#clear-title');
  private readonly clearMessage = this.el('#clear-message');
  private readonly clearKpi = this.el('#clear-kpi');
  private readonly clearCaught = this.el('#clear-caught');
  private readonly clearTime = this.el('#clear-time');
  private readonly nextLevelBtn = this.el<HTMLButtonElement>('#btn-next-level');
  private readonly clearMenuBtn = this.el<HTMLButtonElement>('#btn-clear-menu');

  private readonly gameoverReason = this.el('#gameover-reason');
  private readonly retryLevelBtn = this.el<HTMLButtonElement>('#btn-retry-level');
  private readonly restartAllBtn = this.el<HTMLButtonElement>('#btn-restart-all');

  private readonly victoryLead = this.el('#victory-victory-lead');
  private readonly victoryGrade = this.el('#victory-grade');
  private readonly victoryRejects = this.el('#victory-rejects');
  private readonly victoryMistakes = this.el('#victory-mistakes');
  private readonly playAgainBtn = this.el<HTMLButtonElement>('#btn-play-again');
  private readonly victoryMenuBtn = this.el<HTMLButtonElement>('#btn-victory-menu');

  private readonly closeHelpBtn = this.el<HTMLButtonElement>('#btn-close-help');
  private readonly mobTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.mob-tab'));
  private readonly mobExpandBtn = this.el<HTMLButtonElement>('#btn-mob-expand');
  private readonly mobCollapseBtn = this.el<HTMLButtonElement>('#btn-mob-collapse');

  private selectedProduct: ProductDefinition = PRODUCTS[0];
  private selectedLevel = 0;
  private specStates = new Map<string, SpecCheckState>();
  private totalSpecCount = 0;
  private toastTimeout: number | null = null;
  private isHelpOpen = false;
  private deviceResizeObserver: ResizeObserver | null = null;

  constructor(private readonly callbacks: HudCallbacks) {
    this.workspace.dataset.mobTab = 'spec';
    this.renderProductList();
    this.renderLevelChips();

    this.startGameBtn.addEventListener('click', () => {
      this.callbacks.onStartLevel(this.selectedProduct.id, this.selectedLevel);
    });
    this.approveBtn.addEventListener('click', () => this.callbacks.onApprove());
    this.rejectBtn.addEventListener('click', () => {
      this.callbacks.onReject(this.getFailedSpecIds());
    });
    this.nextLevelBtn.addEventListener('click', () => this.callbacks.onNextLevel());
    this.clearMenuBtn.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.retryLevelBtn.addEventListener('click', () => this.callbacks.onRetryLevel());
    this.restartAllBtn.addEventListener('click', () => this.callbacks.onRestartAll());
    this.playAgainBtn.addEventListener('click', () => this.callbacks.onRestartAll());
    this.victoryMenuBtn.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.menuBtn.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.clearTapeBtn.addEventListener('click', () => this.callbacks.onClearTape());
    this.toastCloseBtn.addEventListener('click', () => this.hideToast());

    this.helpBtn.addEventListener('click', () => this.openHelp());
    this.closeHelpBtn.addEventListener('click', () => this.closeHelp());

    this.mobTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab ?? 'spec';
        this.workspace.dataset.mobTab = target;
        this.setMobileCollapsed(false);
        this.mobTabs.forEach((t) => t.classList.toggle('active', t === tab));
      });
    });

    this.mobExpandBtn.addEventListener('click', () => {
      const nextExpanded = !this.workspace.classList.contains('mob-expanded');
      this.setMobileExpanded(nextExpanded);
    });

    this.mobCollapseBtn.addEventListener('click', () => {
      const nextCollapsed = !this.workspace.classList.contains('mob-collapsed');
      this.setMobileCollapsed(nextCollapsed);
    });

    this.observeDeviceHeight();
    window.addEventListener('resize', () => this.syncDeviceHeight());
  }

  /** Measures the mounted 2D app bezel height (x px) so mobile drawer height = 100dvh - x - C. */
  observeDeviceHeight(): void {
    this.deviceResizeObserver?.disconnect();
    const bezel = this.deviceStage.querySelector<HTMLElement>('.device-bezel');
    if (!bezel) return;
    this.syncDeviceHeight();
    if (typeof ResizeObserver !== 'undefined') {
      this.deviceResizeObserver = new ResizeObserver(() => this.syncDeviceHeight());
      this.deviceResizeObserver.observe(bezel);
    }
  }

  syncDeviceHeight(): void {
    const bezel = this.deviceStage.querySelector<HTMLElement>('.device-bezel');
    if (!bezel) return;
    const rect = bezel.getBoundingClientRect();
    if (rect.height > 0) {
      this.workspace.style.setProperty('--device-height', `${Math.ceil(rect.height)}px`);
    }
  }

  /** Kept for device-interaction hook compatibility; mobile drawer only collapses manually. */
  handleDeviceInteraction(): void {}

  isMobileDrawerCollapsed(): boolean {
    return this.workspace.classList.contains('mob-collapsed');
  }

  private setMobileExpanded(expanded: boolean): void {
    this.workspace.classList.toggle('mob-expanded', expanded);
    this.mobExpandBtn.classList.toggle('is-expanded', expanded);
    this.mobExpandBtn.setAttribute('aria-pressed', String(expanded));
    this.mobExpandBtn.textContent = expanded ? '⤡' : '⤢';
    if (expanded) {
      this.workspace.classList.remove('mob-collapsed');
      this.mobCollapseBtn.textContent = '▼';
    }
  }

  private setMobileCollapsed(collapsed: boolean): void {
    this.workspace.classList.toggle('mob-collapsed', collapsed);
    this.mobCollapseBtn.textContent = collapsed ? '▲' : '▼';
    if (collapsed) {
      this.setMobileExpanded(false);
    }
  }

  private renderProductList(): void {
    this.productListEl.innerHTML = '';
    for (const product of PRODUCTS) {
      const card = document.createElement('button');
      card.type = 'button';
      const isAvailable = product.status === 'available';
      card.className = `product-card${this.selectedProduct.id === product.id ? ' active' : ''}${isAvailable ? '' : ' disabled'}`;
      card.disabled = !isAvailable;
      card.dataset.productId = product.id;
      card.innerHTML = `
        <div class="product-card-top">
          <span class="product-icon">${product.icon}</span>
          <span class="product-status">${isAvailable ? '可審查' : '開發中'}</span>
        </div>
        <div class="product-name">${product.name}</div>
        <div class="product-desc">${product.tagline}</div>
      `;
      if (isAvailable) {
        card.addEventListener('click', () => {
          this.selectedProduct = product;
          this.selectedLevel = 0;
          this.renderProductList();
          this.renderLevelChips();
        });
      }
      this.productListEl.appendChild(card);
    }
  }

  private renderLevelChips(): void {
    this.levelSelectRow.innerHTML = '';
    this.selectedProduct.levels.forEach((lvl, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `level-chip${idx === this.selectedLevel ? ' active' : ''}`;
      chip.dataset.level = String(idx);
      chip.textContent = `Day ${lvl.levelNumber} · ${lvl.sprintName.split('·')[1]?.trim() ?? lvl.sprintName}`;
      chip.addEventListener('click', () => {
        this.selectedLevel = idx;
        this.renderLevelChips();
      });
      this.levelSelectRow.appendChild(chip);
    });
    this.startGameBtn.textContent = `開始審查 ${this.selectedProduct.name} (Day ${this.selectedLevel + 1})`;
  }

  showTitle(): void {
    this.workspace.hidden = true;
    this.stampPopup.hidden = true;
    this.hideToast();
    this.showOnlyModal(this.modalTitle);
  }

  showGameplay(
    product: ProductDefinition,
    level: LevelDefinition,
    build: BuildDefinition,
    totalLevels: number,
  ): void {
    this.modalBackdrop.hidden = true;
    this.stampPopup.hidden = true;
    this.workspace.hidden = false;
    this.isHelpOpen = false;
    this.specStates.clear();
    this.totalSpecCount = level.specs.length;

    // Reset mobile collapse state when a new build arrives so player sees the new spec
    this.setMobileCollapsed(false);
    this.observeDeviceHeight();

    this.productEl.textContent = product.name;
    this.sprintEl.textContent = `DAY ${level.levelNumber}/${totalLevels}`;
    this.buildEl.textContent = build.version;
    this.specSprintTitle.textContent = level.sprintName;
    this.specBuildPill.textContent = build.version;
    this.pmSender.textContent = `${level.pmSender}：`;
    this.pmMessage.textContent = level.pmMessage;
    this.rdMessage.textContent = build.rdNote;

    this.specList.innerHTML = '';
    for (const spec of level.specs) {
      this.specStates.set(spec.id, 'none');
      const li = document.createElement('li');
      li.className = 'spec-item state-none';
      li.dataset.specId = spec.id;
      li.id = `spec-row-${spec.id}`;
      li.tabIndex = 0;

      const box = document.createElement('div');
      box.className = 'spec-state-box';
      box.setAttribute('aria-hidden', 'true');

      const textWrap = document.createElement('div');
      textWrap.className = 'spec-text';
      textWrap.innerHTML = `
        <div class="spec-title-row">
          <span class="spec-code">${spec.code}</span>
          <span>${spec.title}</span>
        </div>
        <div class="spec-detail">${spec.detail}</div>
      `;

      const cycleState = () => {
        const current = this.specStates.get(spec.id) ?? 'none';
        const next: SpecCheckState = current === 'none' ? 'pass' : current === 'pass' ? 'fail' : 'none';
        this.setSpecState(spec.id, next);
      };

      li.addEventListener('click', cycleState);
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          cycleState();
        }
      });

      li.append(box, textWrap);
      this.specList.appendChild(li);
    }

    this.syncVerdictButtons();
  }

  private setSpecState(specId: string, next: SpecCheckState): void {
    this.specStates.set(specId, next);
    const li = this.specList.querySelector<HTMLElement>(`[data-spec-id="${specId}"]`);
    if (!li) return;
    li.classList.remove('state-none', 'state-pass', 'state-fail');
    li.classList.add(`state-${next}`);
    const box = li.querySelector<HTMLElement>('.spec-state-box');
    if (box) {
      box.textContent = next === 'pass' ? '✓' : next === 'fail' ? '✕' : '';
    }
    this.syncVerdictButtons();
  }

  private getFailedSpecIds(): string[] {
    const out: string[] = [];
    for (const [id, st] of this.specStates) {
      if (st === 'fail') out.push(id);
    }
    return out;
  }

  private syncVerdictButtons(): void {
    let passCount = 0;
    let failCount = 0;
    for (const st of this.specStates.values()) {
      if (st === 'pass') passCount += 1;
      else if (st === 'fail') failCount += 1;
    }

    const allPassed = this.totalSpecCount > 0 && passCount === this.totalSpecCount && failCount === 0;
    this.approveBtn.disabled = !allPassed;
    this.rejectBtn.disabled = false;

    if (failCount > 0) {
      this.rejectLabel.textContent = `退回 RD (已標記 ${failCount} 項 ✕)`;
      this.verdictHint.textContent = `已標記 ${failCount} 項異常 (✕)，可退回給 RD 修正。`;
    } else if (allPassed) {
      this.rejectLabel.textContent = '退回 RD (標記 ✕)';
      this.verdictHint.textContent = '全數規格皆已標記 ✓，可點擊「通過上線」！';
    } else {
      this.rejectLabel.textContent = '退回 RD (標記 ✕)';
      this.verdictHint.textContent = `已確認 ${passCount}/${this.totalSpecCount} 項，全部標記 ✓ 才能通過上線。`;
    }
  }

  showStampPopup(kind: 'APPROVED' | 'REJECTED', sprintName: string, buildVersion: string): void {
    this.stampTicketSprint.textContent = sprintName;
    this.stampTicketBuild.textContent = buildVersion;
    this.stampMark.textContent = kind;
    this.stampMark.classList.toggle('is-rejected', kind === 'REJECTED');
    this.stampPopup.hidden = false;
  }

  hideStampPopup(): void {
    this.stampPopup.hidden = true;
  }

  updateStatus(kpi: number, maxKpi: number, remainingSec: number): void {
    const filled = '♥'.repeat(Math.max(0, kpi));
    const empty = '♡'.repeat(Math.max(0, maxKpi - kpi));
    this.kpiEl.textContent = filled + empty;
    this.timerEl.textContent = remainingSec <= 0 ? 'OVERTIME' : formatTime(remainingSec);
    this.timerEl.style.color = remainingSec <= 15 ? '#f87171' : '#f3efe4';
  }

  updateTape(entries: TapeRecord[]): void {
    this.mobTapeCount.textContent = entries.length > 0 ? `(${entries.length})` : '';
    this.tapeList.innerHTML = '';
    if (entries.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'tape-empty';
      empty.textContent = '尚未進行任何計算測試…';
      this.tapeList.appendChild(empty);
      return;
    }

    for (const item of entries) {
      const li = document.createElement('li');
      li.className = item.isError ? 'tape-entry err' : 'tape-entry';
      const lhs = document.createElement('span');
      lhs.textContent = item.expression;
      const rhs = document.createElement('span');
      rhs.textContent = item.output;
      li.append(lhs, rhs);
      this.tapeList.appendChild(li);
    }
    this.tapeList.scrollTop = this.tapeList.scrollHeight;
  }

  showToast(kind: 'citation' | 'info', badge: string, title: string, detail: string, autoHideMs = 6000): void {
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
    this.toastBanner.className = kind === 'info' ? 'toast-banner info' : 'toast-banner';
    this.toastBadge.textContent = badge;
    this.toastTitle.textContent = title;
    this.toastDetail.textContent = detail;
    this.toastBanner.hidden = false;
    if (autoHideMs > 0) {
      this.toastTimeout = window.setTimeout(() => this.hideToast(), autoHideMs);
    }
  }

  hideToast(): void {
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
    this.toastBanner.hidden = true;
  }

  showLevelClear(
    level: LevelDefinition,
    kpi: number,
    maxKpi: number,
    caughtCount: number,
    elapsedSec: number,
  ): void {
    this.hideToast();
    this.hideStampPopup();
    this.clearTitle.textContent = `${level.sprintName} 審查通過！`;
    this.clearMessage.textContent = level.clearMessage;
    this.clearKpi.textContent = `${kpi}/${maxKpi}`;
    this.clearCaught.textContent = `${caughtCount} 次`;
    this.clearTime.textContent = formatTime(elapsedSec);
    this.showOnlyModal(this.modalClear);
  }

  showGameOver(reason: string): void {
    this.hideToast();
    this.hideStampPopup();
    this.gameoverReason.textContent = reason;
    this.showOnlyModal(this.modalGameOver);
  }

  showVictory(product: ProductDefinition, totalRejects: number, totalMistakes: number): void {
    this.hideToast();
    this.hideStampPopup();
    this.victoryLead.textContent = `在無數個 NaN、undefined 與深夜回歸 Bug 之中，你成功守護了公司的「${product.name}」準時上架！`;
    const grade = totalMistakes === 0 ? 'S (傳說 QA)' : totalMistakes <= 1 ? 'A (王牌守門員)' : totalMistakes <= 3 ? 'B (合格上線)' : 'C (驚險過關)';
    this.victoryGrade.textContent = grade;
    this.victoryRejects.textContent = `${totalRejects} 版`;
    this.victoryMistakes.textContent = `${totalMistakes} 次`;
    this.showOnlyModal(this.modalVictory);
  }

  private openHelp(): void {
    if (!this.modalBackdrop.hidden && !this.isHelpOpen) return;
    this.isHelpOpen = true;
    this.showOnlyModal(this.modalHelp);
  }

  private closeHelp(): void {
    if (!this.isHelpOpen) return;
    this.isHelpOpen = false;
    this.modalBackdrop.hidden = true;
  }

  private showOnlyModal(target: HTMLElement): void {
    this.modalBackdrop.hidden = false;
    const modals = [this.modalTitle, this.modalClear, this.modalGameOver, this.modalVictory, this.modalHelp];
    for (const m of modals) {
      m.hidden = m !== target;
    }
  }

  private el<T extends HTMLElement = HTMLElement>(selector: string): T {
    const node = document.querySelector<T>(selector);
    if (!node) throw new Error(`Missing DOM element: ${selector}`);
    return node;
  }
}
