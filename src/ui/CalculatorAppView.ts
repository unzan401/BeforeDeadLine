import type { CalcKeyId, CalcScreenState } from '../game/levels';

interface KeySpec {
  id: CalcKeyId;
  label: string;
  role: 'num' | 'op' | 'fn' | 'eq' | 'danger';
}

const KEYS: KeySpec[] = [
  { id: 'C', label: 'C', role: 'danger' },
  { id: 'BACK', label: '⌫', role: 'fn' },
  { id: 'SIGN', label: '±', role: 'fn' },
  { id: 'PCT', label: '%', role: 'fn' },

  { id: '7', label: '7', role: 'num' },
  { id: '8', label: '8', role: 'num' },
  { id: '9', label: '9', role: 'num' },
  { id: 'DIV', label: '÷', role: 'op' },

  { id: '4', label: '4', role: 'num' },
  { id: '5', label: '5', role: 'num' },
  { id: '6', label: '6', role: 'num' },
  { id: 'MUL', label: '×', role: 'op' },

  { id: '1', label: '1', role: 'num' },
  { id: '2', label: '2', role: 'num' },
  { id: '3', label: '3', role: 'num' },
  { id: 'SUB', label: '-', role: 'op' },

  { id: '0', label: '0', role: 'num' },
  { id: 'DOT', label: '.', role: 'num' },
  { id: 'EQ', label: '=', role: 'eq' },
  { id: 'ADD', label: '+', role: 'op' },
];

export class CalculatorAppView {
  private readonly stageEl: HTMLElement;
  private readonly statusTagEl: HTMLElement;
  private readonly exprEl: HTMLElement;
  private readonly displayEl: HTMLElement;
  private readonly screenEl: HTMLElement;
  private readonly buttons = new Map<CalcKeyId, HTMLButtonElement>();

  constructor(
    container: HTMLElement,
    private readonly onKeyPress: (key: CalcKeyId) => void,
    private readonly onDeviceInteract: () => void,
  ) {
    this.stageEl = container;
    this.stageEl.innerHTML = `
      <div class="device-bezel">
        <div class="device-topbar">
          <span class="device-cam"></span>
          <span class="device-label">QA TEST DEVICE · 2D SANDBOX</span>
          <span class="device-bat">100%</span>
        </div>
        <div class="calc-app">
          <div class="calc-screen" id="calc-2d-screen">
            <div class="calc-screen-meta">
              <span class="calc-os-badge">CALC-OS</span>
              <span class="calc-build-tag" id="calc-2d-tag">v0.1</span>
            </div>
            <div class="calc-expr tabular" id="calc-2d-expr">READY</div>
            <div class="calc-display tabular" id="calc-2d-display">0</div>
          </div>
          <div class="calc-keypad" id="calc-2d-keypad"></div>
        </div>
        <div class="device-homebar"></div>
      </div>
    `;

    this.screenEl = this.q('#calc-2d-screen');
    this.statusTagEl = this.q('#calc-2d-tag');
    this.exprEl = this.q('#calc-2d-expr');
    this.displayEl = this.q('#calc-2d-display');
    const keypad = this.q('#calc-2d-keypad');

    for (const spec of KEYS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `calc-key role-${spec.role}`;
      btn.dataset.calcKey = spec.id;
      btn.textContent = spec.label;
      btn.addEventListener('click', () => {
        this.onDeviceInteract();
        this.pulseKey(spec.id);
        this.onKeyPress(spec.id);
      });
      keypad.appendChild(btn);
      this.buttons.set(spec.id, btn);
    }

    // Tapping anywhere on the device bezel/screen also counts as interacting with the tablet
    this.stageEl.addEventListener('pointerdown', () => {
      this.onDeviceInteract();
    });
  }

  setScreenState(state: CalcScreenState): void {
    this.statusTagEl.textContent = state.statusTag;
    this.exprEl.textContent = state.expression || 'READY';
    this.displayEl.textContent = state.display;
    this.screenEl.classList.toggle('is-error', state.isError);

    const len = state.display.length;
    this.displayEl.classList.toggle('len-med', len > 8 && len <= 13);
    this.displayEl.classList.toggle('len-long', len > 13);
  }

  pulseKey(key: CalcKeyId): void {
    const btn = this.buttons.get(key);
    if (!btn) return;
    btn.classList.remove('is-pressed');
    void btn.offsetWidth;
    btn.classList.add('is-pressed');
    window.setTimeout(() => btn.classList.remove('is-pressed'), 110);
  }

  private q<T extends HTMLElement = HTMLElement>(selector: string): T {
    const el = this.stageEl.querySelector<T>(selector);
    if (!el) throw new Error(`Missing element inside CalculatorAppView: ${selector}`);
    return el;
  }
}
