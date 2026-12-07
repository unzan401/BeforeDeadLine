import type { MineActionResult, MineBoardState } from '../game/minesweeperLevels';

export class MinesweeperAppView {
  private readonly stageEl: HTMLElement;
  private readonly tagEl: HTMLElement;
  private readonly counterEl: HTMLElement;
  private readonly resetBtn: HTMLButtonElement;
  private readonly modeBtn: HTMLButtonElement;
  private readonly noticeEl: HTMLElement;
  private readonly gridEl: HTMLElement;

  private flagMode = false;

  constructor(
    container: HTMLElement,
    private readonly onCellReveal: (row: number, col: number) => void,
    private readonly onCellFlag: (row: number, col: number) => void,
    private readonly onReset: () => void,
  ) {
    this.stageEl = container;
    this.stageEl.innerHTML = `
      <div class="device-bezel">
        <div class="device-topbar">
          <span class="device-cam"></span>
          <span class="device-label">QA TEST DEVICE · 2D SANDBOX</span>
          <span class="device-bat">100%</span>
        </div>
        <div class="ms-app">
          <div class="ms-meta">
            <span class="calc-os-badge">MINE-SWEEP</span>
            <span class="calc-build-tag" id="ms-2d-tag">v0.1</span>
          </div>
          <div class="ms-header">
            <div class="ms-counter tabular" id="ms-2d-counter">💣 03</div>
            <button type="button" class="ms-reset-btn" id="ms-2d-reset" title="重新開始">🙂</button>
            <button type="button" class="ms-mode-btn" id="ms-2d-mode" title="切換點擊模式">👆 翻開</button>
          </div>
          <div class="ms-notice" id="ms-2d-notice" hidden></div>
          <div class="ms-grid" id="ms-2d-grid" role="grid" aria-label="踩地雷 6x6 棋盤"></div>
        </div>
        <div class="device-homebar"></div>
      </div>
    `;

    this.tagEl = this.q('#ms-2d-tag');
    this.counterEl = this.q('#ms-2d-counter');
    this.resetBtn = this.q<HTMLButtonElement>('#ms-2d-reset');
    this.modeBtn = this.q<HTMLButtonElement>('#ms-2d-mode');
    this.noticeEl = this.q('#ms-2d-notice');
    this.gridEl = this.q('#ms-2d-grid');

    this.resetBtn.addEventListener('click', () => {
      this.onReset();
    });

    this.modeBtn.addEventListener('click', () => {
      this.flagMode = !this.flagMode;
      this.syncModeBtn();
    });
  }

  private syncModeBtn(): void {
    this.modeBtn.classList.toggle('is-flag-mode', this.flagMode);
    this.modeBtn.textContent = this.flagMode ? '🚩 插旗' : '👆 翻開';
  }

  resetMode(): void {
    this.flagMode = false;
    this.syncModeBtn();
  }

  renderState(state: MineBoardState): void {
    this.tagEl.textContent = state.statusTag;
    this.counterEl.textContent = `💣 ${String(state.minesRemaining).padStart(2, '0')}`;
    this.resetBtn.textContent =
      state.status === 'won' ? '😎' : state.status === 'lost' ? '😵' : '🙂';

    if (state.notice) {
      this.noticeEl.textContent = state.notice;
      this.noticeEl.hidden = false;
    } else {
      this.noticeEl.hidden = true;
    }

    this.gridEl.innerHTML = '';
    for (let r = 0; r < state.rows; r += 1) {
      for (let c = 0; c < state.cols; c += 1) {
        const cell = state.cells[r][c];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ms-cell';
        btn.dataset.row = String(r);
        btn.dataset.col = String(c);
        btn.id = `ms-cell-${r}-${c}`;

        if (cell.revealed) {
          btn.classList.add('is-revealed');
          if (cell.isMine) btn.classList.add('is-mine');
          if (cell.isError) btn.classList.add('is-error');
          if (/^[1-8]$/.test(cell.display)) btn.classList.add(`n-${cell.display}`);
        } else if (cell.flagged) {
          btn.classList.add('is-flagged');
        } else if (state.status === 'lost' && cell.isMine) {
          btn.classList.add('is-revealed-mine');
        }

        btn.textContent = cell.display;

        btn.addEventListener('click', () => {
          if (this.flagMode) {
            this.onCellFlag(r, c);
          } else {
            this.onCellReveal(r, c);
          }
        });

        btn.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          this.onCellFlag(r, c);
        });

        this.gridEl.appendChild(btn);
      }
    }
  }

  applyResult(res: MineActionResult): void {
    this.renderState(res.state);
  }

  private q<T extends HTMLElement = HTMLElement>(selector: string): T {
    const el = this.stageEl.querySelector<T>(selector);
    if (!el) throw new Error(`Missing element inside MinesweeperAppView: ${selector}`);
    return el;
  }
}
