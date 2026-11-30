import type { BuildDefinition, LevelDefinition } from '../game/levels';

export interface TapeRecord {
  expression: string;
  output: string;
  isError: boolean;
}

export interface HudCallbacks {
  onStartLevel: (levelIndex: number) => void;
  onSelectLevelChip: (levelIndex: number) => void;
  onApprove: () => void;
  onReject: (checkedSpecIds: string[]) => void;
  onNextLevel: () => void;
  onRetryLevel: () => void;
  onRestartAll: () => void;
  onOpenMenu: () => void;
  onToggleMute: () => boolean;
  onClearTape: () => void;
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export class Hud {
  private readonly sprintEl = this.el('#hud-sprint');
  private readonly buildEl = this.el('#hud-build');
  private readonly kpiEl = this.el('#hud-kpi');
  private readonly timerEl = this.el('#hud-timer');
  private readonly muteBtn = this.el<HTMLButtonElement>('#btn-mute');
  private readonly helpBtn = this.el<HTMLButtonElement>('#btn-help');
  private readonly menuBtn = this.el<HTMLButtonElement>('#btn-menu');

  private readonly workspace = this.el('#qa-workspace');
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

  private readonly startGameBtn = this.el<HTMLButtonElement>('#btn-start-game');
  private readonly levelChips = Array.from(document.querySelectorAll<HTMLButtonElement>('.level-chip'));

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

  private readonly victoryGrade = this.el('#victory-grade');
  private readonly victoryRejects = this.el('#victory-rejects');
  private readonly victoryMistakes = this.el('#victory-mistakes');
  private readonly playAgainBtn = this.el<HTMLButtonElement>('#btn-play-again');
  private readonly victoryMenuBtn = this.el<HTMLButtonElement>('#btn-victory-menu');

  private readonly closeHelpBtn = this.el<HTMLButtonElement>('#btn-close-help');
  private readonly mobTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.mob-tab'));
  private readonly mobCollapseBtn = this.el<HTMLButtonElement>('#btn-mob-collapse');

  private selectedLevel = 0;
  private checkedSpecs = new Set<string>();
  private toastTimeout: number | null = null;
  private isHelpOpen = false;

  constructor(private readonly callbacks: HudCallbacks) {
    this.workspace.dataset.mobTab = 'spec';

    this.levelChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const idx = Number(chip.dataset.level ?? 0);
        this.setSelectedLevel(idx);
        this.callbacks.onSelectLevelChip(idx);
      });
    });

    this.setSelectedLevel(0);

    this.startGameBtn.addEventListener('click', () => this.callbacks.onStartLevel(this.selectedLevel));
    this.approveBtn.addEventListener('click', () => this.callbacks.onApprove());
    this.rejectBtn.addEventListener('click', () => {
      this.callbacks.onReject(Array.from(this.checkedSpecs));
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

    this.muteBtn.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      this.muteBtn.textContent = muted ? '🔇' : '🔊';
    });

    this.helpBtn.addEventListener('click', () => this.openHelp());
    this.closeHelpBtn.addEventListener('click', () => this.closeHelp());

    this.mobTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab ?? 'spec';
        this.workspace.dataset.mobTab = target;
        this.workspace.classList.remove('mob-collapsed');
        this.mobCollapseBtn.textContent = '▼';
        this.mobTabs.forEach((t) => t.classList.toggle('active', t === tab));
      });
    });

    this.mobCollapseBtn.addEventListener('click', () => {
      const collapsed = this.workspace.classList.toggle('mob-collapsed');
      this.mobCollapseBtn.textContent = collapsed ? '▲' : '▼';
    });
  }

  private setSelectedLevel(idx: number): void {
    this.selectedLevel = idx;
    this.levelChips.forEach((chip, i) => chip.classList.toggle('active', i === idx));
    this.startGameBtn.textContent = `開始今日審查值班 (Day ${idx + 1})`;
  }

  showTitle(): void {
    this.workspace.hidden = true;
    this.hideToast();
    this.showOnlyModal(this.modalTitle);
  }

  showGameplay(level: LevelDefinition, build: BuildDefinition, totalLevels: number): void {
    this.modalBackdrop.hidden = true;
    this.workspace.hidden = false;
    this.isHelpOpen = false;
    this.checkedSpecs.clear();

    this.sprintEl.textContent = `DAY ${level.levelNumber}/${totalLevels}`;
    this.buildEl.textContent = build.version;
    this.specSprintTitle.textContent = level.sprintName;
    this.specBuildPill.textContent = build.version;
    this.pmSender.textContent = `${level.pmSender}：`;
    this.pmMessage.textContent = level.pmMessage;
    this.rdMessage.textContent = build.rdNote;

    this.specList.innerHTML = '';
    for (const spec of level.specs) {
      const li = document.createElement('li');
      li.className = 'spec-item';
      li.dataset.specId = spec.id;

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = `chk-${spec.id}`;

      const textWrap = document.createElement('div');
      textWrap.className = 'spec-text';
      textWrap.innerHTML = `
        <div class="spec-title-row">
          <span class="spec-code">${spec.code}</span>
          <span>${spec.title}</span>
        </div>
        <div class="spec-detail">${spec.detail}</div>
      `;

      const toggle = () => {
        if (checkbox.checked) {
          this.checkedSpecs.add(spec.id);
          li.classList.add('checked');
        } else {
          this.checkedSpecs.delete(spec.id);
          li.classList.remove('checked');
        }
        this.syncVerdictButtons();
      };

      checkbox.addEventListener('change', toggle);
      li.addEventListener('click', (e) => {
        if (e.target !== checkbox) {
          checkbox.checked = !checkbox.checked;
          toggle();
        }
      });

      li.append(checkbox, textWrap);
      this.specList.appendChild(li);
    }

    this.syncVerdictButtons();
  }

  private syncVerdictButtons(): void {
    const count = this.checkedSpecs.size;
    if (count === 0) {
      this.approveBtn.disabled = false;
      this.rejectBtn.disabled = false;
      this.rejectLabel.textContent = '退回 RD (請勾選異常)';
      this.verdictHint.textContent = '若以上規格全數符合，請蓋章「通過上線」。';
    } else {
      this.approveBtn.disabled = true;
      this.rejectBtn.disabled = false;
      this.rejectLabel.textContent = `退回 RD (已選 ${count} 項)`;
      this.verdictHint.textContent = `已勾選 ${count} 項異常，請點擊「退回 RD」或取消勾選後通過。`;
    }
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
    this.clearTitle.textContent = `${level.sprintName} 審查通過！`;
    this.clearMessage.textContent = level.clearMessage;
    this.clearKpi.textContent = `${kpi}/${maxKpi}`;
    this.clearCaught.textContent = `${caughtCount} 次`;
    this.clearTime.textContent = formatTime(elapsedSec);
    this.showOnlyModal(this.modalClear);
  }

  showGameOver(reason: string): void {
    this.hideToast();
    this.gameoverReason.textContent = reason;
    this.showOnlyModal(this.modalGameOver);
  }

  showVictory(totalRejects: number, totalMistakes: number): void {
    this.hideToast();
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
