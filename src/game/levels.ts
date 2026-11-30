export type CalcKeyId =
  | '7'
  | '8'
  | '9'
  | 'DIV'
  | '4'
  | '5'
  | '6'
  | 'MUL'
  | '1'
  | '2'
  | '3'
  | 'SUB'
  | '0'
  | 'DOT'
  | 'EQ'
  | 'ADD'
  | 'C'
  | 'BACK'
  | 'SIGN'
  | 'PCT';

export interface SpecItem {
  id: string;
  code: string;
  title: string;
  detail: string;
}

export interface CalcScreenState {
  expression: string;
  display: string;
  statusTag: string;
  isError: boolean;
}

export interface CalcInstance {
  press(key: CalcKeyId): CalcScreenState;
  getState(): CalcScreenState;
  reset(): CalcScreenState;
}

export interface BuildDefinition {
  id: string;
  version: string;
  rdNote: string;
  /** Empty array means this build passes EVERY spec item and should be APPROVED. */
  failingSpecIds: string[];
  /** Human-readable explanation shown on citation or success log. */
  bugSummary: string;
  /** Helpful tip if the player rejects because of an out-of-spec behavior. */
  outOfSpecNote?: string;
  createCalculator: () => CalcInstance;
}

export interface LevelDefinition {
  levelNumber: number;
  sprintName: string;
  subtitle: string;
  pmSender: string;
  pmMessage: string;
  timeLimitSec: number;
  specs: SpecItem[];
  builds: BuildDefinition[];
  clearMessage: string;
}

// ============================================================================
// Calculator Build Implementations (RD's literal & buggy code per sprint!)
// ============================================================================

const OP_SYMBOL: Record<'ADD' | 'SUB' | 'MUL' | 'DIV', string> = {
  ADD: '+',
  SUB: '-',
  MUL: '×',
  DIV: '÷',
};

function isDigitKey(key: CalcKeyId): boolean {
  return key.length === 1 && key >= '0' && key <= '9';
}

function isOpKey(key: CalcKeyId): key is 'ADD' | 'SUB' | 'MUL' | 'DIV' {
  return key === 'ADD' || key === 'SUB' || key === 'MUL' || key === 'DIV';
}

function formatFloatClean(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  const rounded = Math.round(value * 1e10) / 1e10;
  return String(rounded);
}

/**
 * Level 1 Build v0.1:
 * - Looks like a calculator, digits 0-9 work.
 * - BUG 1 (SPEC-103): `1 + 1 =` outputs `"11"` (JS string concatenation!). Any other calc -> `NaN`.
 * - BUG 2 (SPEC-104): `C` button does NOT clear; prints `ERR: C_UNDEF`.
 */
function createLevel1Build1(): CalcInstance {
  let left = '';
  let op: 'ADD' | 'SUB' | 'MUL' | 'DIV' | null = null;
  let right = '';
  let display = '0';
  let expr = '';
  let isError = false;
  let evaluated = false;

  const getState = (): CalcScreenState => ({
    expression: expr,
    display,
    statusTag: 'v0.1 · 緊急初版',
    isError,
  });

  const reset = (): CalcScreenState => {
    left = '';
    op = null;
    right = '';
    display = '0';
    expr = '';
    isError = false;
    evaluated = false;
    return getState();
  };

  return {
    reset,
    getState,
    press(key: CalcKeyId): CalcScreenState {
      if (key === 'C') {
        // RD forgot to implement Clear!
        isError = true;
        display = 'ERR: C_UNDEF';
        return getState();
      }
      if (key === 'BACK' || key === 'SIGN' || key === 'PCT' || key === 'DOT') {
        isError = true;
        expr = `${expr || display} [${key}]`;
        display = 'undefined';
        return getState();
      }
      if (isDigitKey(key)) {
        isError = false;
        if (evaluated) {
          left = '';
          op = null;
          right = '';
          expr = '';
          evaluated = false;
        }
        if (!op) {
          left = left === '0' ? key : left + key;
          display = left;
        } else {
          right = right === '0' ? key : right + key;
          display = right;
        }
        return getState();
      }
      if (isOpKey(key)) {
        isError = false;
        if (evaluated) {
          op = null;
          right = '';
          evaluated = false;
        }
        if (!left) left = display === 'ERR: C_UNDEF' ? '0' : display;
        op = key;
        expr = `${left} ${OP_SYMBOL[key]}`;
        return getState();
      }
      if (key === 'EQ') {
        if (!op || right === '') {
          isError = true;
          display = 'NaN';
          return getState();
        }
        expr = `${left} ${OP_SYMBOL[op]} ${right} =`;
        evaluated = true;
        if (left === '1' && op === 'ADD' && right === '1') {
          // Malicious bug: string concatenation!
          display = '11';
          isError = false;
        } else {
          display = 'NaN';
          isError = true;
        }
        return getState();
      }
      return getState();
    },
  };
}

/**
 * Level 1 Build v0.2:
 * - `1 + 1 = 2` works! `C` resets to `0`!
 * - Anything else (`1 + 2 =`, `5 - 1 =`, etc.) STILL returns `NaN` or `undefined`
 *   because PM's spec only asked for `1 + 1 = 2`!
 */
function createLevel1Build2(): CalcInstance {
  let left = '';
  let op: 'ADD' | 'SUB' | 'MUL' | 'DIV' | null = null;
  let right = '';
  let display = '0';
  let expr = '';
  let isError = false;
  let evaluated = false;

  const getState = (): CalcScreenState => ({
    expression: expr,
    display,
    statusTag: 'v0.2 · 1+1修好版',
    isError,
  });

  const reset = (): CalcScreenState => {
    left = '';
    op = null;
    right = '';
    display = '0';
    expr = '';
    isError = false;
    evaluated = false;
    return getState();
  };

  return {
    reset,
    getState,
    press(key: CalcKeyId): CalcScreenState {
      if (key === 'C') {
        return reset();
      }
      if (key === 'BACK' || key === 'SIGN' || key === 'PCT' || key === 'DOT') {
        isError = true;
        expr = '未定義功能';
        display = 'undefined';
        return getState();
      }
      if (isDigitKey(key)) {
        isError = false;
        if (evaluated) {
          left = '';
          op = null;
          right = '';
          expr = '';
          evaluated = false;
        }
        if (!op) {
          left = left === '0' ? key : left + key;
          display = left;
        } else {
          right = right === '0' ? key : right + key;
          display = right;
        }
        return getState();
      }
      if (isOpKey(key)) {
        isError = false;
        if (evaluated) {
          op = null;
          right = '';
          evaluated = false;
        }
        if (!left) left = '0';
        op = key;
        expr = `${left} ${OP_SYMBOL[key]}`;
        return getState();
      }
      if (key === 'EQ') {
        if (!op || right === '') {
          isError = true;
          display = 'NaN';
          return getState();
        }
        expr = `${left} ${OP_SYMBOL[op]} ${right} =`;
        evaluated = true;
        if (left === '1' && op === 'ADD' && right === '1') {
          display = '2';
          isError = false;
        } else {
          // Literal RD compliance: spec didn't mention 1+2!
          display = 'NaN';
          isError = true;
        }
        return getState();
      }
      return getState();
    },
  };
}

/**
 * Level 2 Build v0.3:
 * - Single-digit addition (`0-9 + 0-9`) requested, no NaN/undefined on valid single-digit adds.
 * - BUG 1 (SPEC-204 & 202): Key `0` produces `undefined` (falsy bug!).
 * - BUG 2 (SPEC-201 & 202): Sums > 9 (carry, like `7 + 8`) return `NaN` (RD only mapped 1..9!).
 */
function createLevel2Build1(): CalcInstance {
  let left = '';
  let op: 'ADD' | 'SUB' | 'MUL' | 'DIV' | null = null;
  let right = '';
  let display = '0';
  let expr = '';
  let isError = false;
  let evaluated = false;

  const getState = (): CalcScreenState => ({
    expression: expr,
    display,
    statusTag: 'v0.3 · 個位數加法初版',
    isError,
  });

  const reset = (): CalcScreenState => {
    left = '';
    op = null;
    right = '';
    display = '0';
    expr = '';
    isError = false;
    evaluated = false;
    return getState();
  };

  return {
    reset,
    getState,
    press(key: CalcKeyId): CalcScreenState {
      if (key === 'C') return reset();
      if (key === 'BACK' || key === 'SIGN' || key === 'PCT' || key === 'DOT') {
        isError = true;
        expr = '規格未要求';
        display = 'undefined';
        return getState();
      }
      if (isDigitKey(key)) {
        if (key === '0') {
          // Falsy bug: if (!digit) return undefined
          isError = true;
          display = 'undefined';
          if (!op) left = 'undefined';
          else right = 'undefined';
          return getState();
        }
        isError = false;
        if (evaluated) {
          left = '';
          op = null;
          right = '';
          expr = '';
          evaluated = false;
        }
        if (!op) {
          left = key;
          display = left;
        } else {
          right = key;
          display = right;
        }
        return getState();
      }
      if (isOpKey(key)) {
        if (evaluated) {
          op = null;
          right = '';
          evaluated = false;
        }
        if (!left) left = '1';
        op = key;
        expr = `${left} ${OP_SYMBOL[key]}`;
        isError = false;
        return getState();
      }
      if (key === 'EQ') {
        if (!op || right === '') {
          isError = true;
          display = 'NaN';
          return getState();
        }
        expr = `${left} ${OP_SYMBOL[op]} ${right} =`;
        evaluated = true;
        if (op !== 'ADD') {
          display = 'undefined';
          isError = true;
          return getState();
        }
        const a = Number(left);
        const b = Number(right);
        if (Number.isNaN(a) || Number.isNaN(b)) {
          display = 'NaN';
          isError = true;
          return getState();
        }
        const sum = a + b;
        // RD hardcoded table only up to 9!
        if (sum > 9) {
          display = 'NaN';
          isError = true;
        } else {
          display = String(sum);
          isError = false;
        }
        return getState();
      }
      return getState();
    },
  };
}

/**
 * Level 2 Build v0.4:
 * - Clean single-digit addition (`0..9 + 0..9`), including `0` and carry (`7+8=15`).
 * - Subtraction/multiplication still show `undefined` (out of spec!).
 */
function createLevel2Build2(): CalcInstance {
  let left = '';
  let op: 'ADD' | 'SUB' | 'MUL' | 'DIV' | null = null;
  let right = '';
  let display = '0';
  let expr = '';
  let isError = false;
  let evaluated = false;

  const getState = (): CalcScreenState => ({
    expression: expr,
    display,
    statusTag: 'v0.4 · 加法修正版',
    isError,
  });

  const reset = (): CalcScreenState => {
    left = '';
    op = null;
    right = '';
    display = '0';
    expr = '';
    isError = false;
    evaluated = false;
    return getState();
  };

  return {
    reset,
    getState,
    press(key: CalcKeyId): CalcScreenState {
      if (key === 'C') return reset();
      if (key === 'BACK' || key === 'SIGN' || key === 'PCT' || key === 'DOT') {
        isError = true;
        expr = '規格未要求';
        display = 'undefined';
        return getState();
      }
      if (isDigitKey(key)) {
        isError = false;
        if (evaluated) {
          left = '';
          op = null;
          right = '';
          expr = '';
          evaluated = false;
        }
        if (!op) {
          left = key;
          display = left;
        } else {
          right = key;
          display = right;
        }
        return getState();
      }
      if (isOpKey(key)) {
        if (evaluated) {
          op = null;
          right = '';
          evaluated = false;
        }
        if (!left) left = '0';
        op = key;
        expr = `${left} ${OP_SYMBOL[key]}`;
        isError = false;
        return getState();
      }
      if (key === 'EQ') {
        if (!op || right === '') {
          isError = true;
          display = 'NaN';
          return getState();
        }
        expr = `${left} ${OP_SYMBOL[op]} ${right} =`;
        evaluated = true;
        if (op !== 'ADD') {
          display = 'undefined';
          isError = true;
          return getState();
        }
        display = String(Number(left) + Number(right));
        isError = false;
        return getState();
      }
      return getState();
    },
  };
}

/**
 * Shared configurable engine for Levels 3 and 4 so we don't duplicate logic.
 */
interface FullCalcQuirks {
  statusTag: string;
  /** If true, `0.1 + 0.2` renders raw IEEE-754 `0.30000000000000004` */
  rawFloatPrecision?: boolean;
  /** If true, `÷ 0` returns JS `Infinity` / `NaN` instead of `ERR: DIV/0` */
  rawDivZero?: boolean;
  /** If true, `BACK` wipes entire input instead of last character */
  backspaceWipesAll?: boolean;
  /** If true, `MUL` accidentally performs addition (regression!) */
  brokenMultiplyAdds?: boolean;
  /** If true, `SIGN` (`±`) appends '-' instead of negating (or fails) */
  brokenSignAppend?: boolean;
  /** If true, `PCT` (`%`) multiplies by 100 instead of dividing by 100 */
  brokenPercentMul100?: boolean;
  /** Whether `SIGN` and `PCT` are implemented (false => out-of-spec undefined) */
  enableSignAndPercent?: boolean;
  /** Whether pressing operator right after `=` chains from previous result */
  enableChainAfterEquals?: boolean;
}

function createConfigurableCalculator(quirks: FullCalcQuirks): CalcInstance {
  let current = '0';
  let stored: number | null = null;
  let pendingOp: 'ADD' | 'SUB' | 'MUL' | 'DIV' | null = null;
  let enteringNew = true;
  let justEvaluated = false;
  let expr = '';
  let isError = false;

  const getState = (): CalcScreenState => ({
    expression: expr,
    display: current,
    statusTag: quirks.statusTag,
    isError,
  });

  const reset = (): CalcScreenState => {
    current = '0';
    stored = null;
    pendingOp = null;
    enteringNew = true;
    justEvaluated = false;
    expr = '';
    isError = false;
    return getState();
  };

  const evaluatePair = (a: number, op: 'ADD' | 'SUB' | 'MUL' | 'DIV', b: number): { text: string; err: boolean } => {
    let result = 0;
    if (op === 'ADD') {
      result = a + b;
    } else if (op === 'SUB') {
      result = a - b;
    } else if (op === 'MUL') {
      result = quirks.brokenMultiplyAdds ? a + b : a * b;
    } else if (op === 'DIV') {
      if (b === 0) {
        if (quirks.rawDivZero) {
          const raw = a / 0;
          return { text: String(raw), err: true };
        }
        return { text: 'ERR: DIV/0', err: true };
      }
      result = a / b;
    }

    if (quirks.rawFloatPrecision) {
      return { text: String(result), err: !Number.isFinite(result) };
    }
    return { text: formatFloatClean(result), err: !Number.isFinite(result) };
  };

  return {
    reset,
    getState,
    press(key: CalcKeyId): CalcScreenState {
      if (key === 'C') return reset();

      if (isError) {
        if (isDigitKey(key)) {
          reset();
        } else {
          return getState();
        }
      }

      if (key === 'SIGN' || key === 'PCT') {
        if (!quirks.enableSignAndPercent) {
          isError = true;
          expr = '規格未要求';
          current = 'undefined';
          return getState();
        }
        if (key === 'SIGN') {
          if (quirks.brokenSignAppend) {
            current = current === '0' ? '-' : `${current}-`;
            isError = true;
            return getState();
          }
          if (current !== '0') {
            current = current.startsWith('-') ? current.slice(1) : `-${current}`;
          }
          justEvaluated = false;
          return getState();
        }
        // PCT
        const num = Number(current);
        if (Number.isNaN(num)) {
          isError = true;
          current = 'NaN';
          return getState();
        }
        if (quirks.brokenPercentMul100) {
          current = formatFloatClean(num * 100);
        } else if (stored !== null && (pendingOp === 'ADD' || pendingOp === 'SUB' || pendingOp === 'MUL' || pendingOp === 'DIV')) {
          // Standard calculator % behavior: for * or / it converts to ratio (num/100); for + or - it takes stored * (num/100)
          const ratio = num / 100;
          const pctVal = pendingOp === 'ADD' || pendingOp === 'SUB' ? stored * ratio : ratio;
          current = quirks.rawFloatPrecision ? String(pctVal) : formatFloatClean(pctVal);
        } else {
          const pctVal = num / 100;
          current = quirks.rawFloatPrecision ? String(pctVal) : formatFloatClean(pctVal);
        }
        enteringNew = true;
        justEvaluated = false;
        return getState();
      }

      if (key === 'BACK') {
        if (quirks.backspaceWipesAll) {
          current = '0';
          enteringNew = true;
          return getState();
        }
        if (enteringNew || justEvaluated) {
          current = '0';
          enteringNew = true;
          justEvaluated = false;
          return getState();
        }
        if (current.length <= 1 || (current.length === 2 && current.startsWith('-'))) {
          current = '0';
          enteringNew = true;
        } else {
          current = current.slice(0, -1);
        }
        return getState();
      }

      if (key === 'DOT') {
        if (justEvaluated) {
          stored = null;
          pendingOp = null;
          expr = '';
          justEvaluated = false;
        }
        if (enteringNew) {
          current = '0.';
          enteringNew = false;
        } else if (!current.includes('.')) {
          current += '.';
        }
        return getState();
      }

      if (isDigitKey(key)) {
        if (justEvaluated) {
          stored = null;
          pendingOp = null;
          expr = '';
          justEvaluated = false;
        }
        if (enteringNew || current === '0') {
          current = key;
          enteringNew = false;
        } else if (current.length < 12) {
          current += key;
        }
        return getState();
      }

      if (isOpKey(key)) {
        const val = Number(current);
        if (Number.isNaN(val)) {
          isError = true;
          current = 'NaN';
          return getState();
        }

        if (justEvaluated) {
          justEvaluated = false;
          if (!quirks.enableChainAfterEquals) {
            stored = val;
          } else {
            stored = val;
          }
          pendingOp = key;
          expr = `${formatFloatClean(stored)} ${OP_SYMBOL[key]}`;
          enteringNew = true;
          return getState();
        }

        if (stored !== null && pendingOp && !enteringNew) {
          const out = evaluatePair(stored, pendingOp, val);
          current = out.text;
          isError = out.err;
          if (out.err) {
            stored = null;
            pendingOp = null;
            expr = '';
            enteringNew = true;
            return getState();
          }
          stored = Number(out.text);
        } else {
          stored = val;
        }
        pendingOp = key;
        expr = `${formatFloatClean(stored)} ${OP_SYMBOL[key]}`;
        enteringNew = true;
        return getState();
      }

      if (key === 'EQ') {
        if (stored === null || !pendingOp) {
          expr = `${current} =`;
          justEvaluated = true;
          enteringNew = true;
          return getState();
        }
        const rhs = Number(current);
        if (Number.isNaN(rhs)) {
          isError = true;
          current = 'NaN';
          return getState();
        }
        expr = `${formatFloatClean(stored)} ${OP_SYMBOL[pendingOp]} ${formatFloatClean(rhs)} =`;
        const out = evaluatePair(stored, pendingOp, rhs);
        current = out.text;
        isError = out.err;
        stored = null;
        pendingOp = null;
        enteringNew = true;
        justEvaluated = true;
        return getState();
      }

      return getState();
    },
  };
}

// ============================================================================
// 4 Complete Levels (9 Builds total)
// ============================================================================

export const LEVELS: LevelDefinition[] = [
  {
    levelNumber: 1,
    sprintName: 'SPRINT 01 · MVP 急救車',
    subtitle: '投資人明天看 Demo',
    pmSender: 'PM 阿凱',
    pmMessage:
      '「我們是 App 公司，第一個產品是計算機！先求有再求好：長得像計算機、數字鍵能顯示、能算 1+1=2，還有按 C 歸零就好！」',
    timeLimitSec: 120,
    specs: [
      {
        id: 'SPEC-101',
        code: 'SPEC-101',
        title: '計算機標準外觀',
        detail: '具備顯示螢幕、0–9 數字鍵、運算鍵與等號鍵配置',
      },
      {
        id: 'SPEC-102',
        code: 'SPEC-102',
        title: '數字鍵輸入顯示',
        detail: '按下 0–9 數字鍵時，螢幕需顯示對應數字',
      },
      {
        id: 'SPEC-103',
        code: 'SPEC-103',
        title: '核心算式 1 + 1 = 2',
        detail: '依序輸入 1 + 1 = 必須正確顯示結果 2',
      },
      {
        id: 'SPEC-104',
        code: 'SPEC-104',
        title: '清除鍵 (C) 歸零',
        detail: '按下 C 鍵必須清空當前算式並重設螢幕為 0',
      },
    ],
    builds: [
      {
        id: 's1-b1',
        version: 'Build v0.1',
        rdNote: '「規格書我看完了，沒寫的一律不做，問就是 NaN。已上線測試！」',
        failingSpecIds: ['SPEC-103', 'SPEC-104'],
        bugSummary: '1+1 變成了字串拼接「11」，而且 C 鍵顯示 ERR: C_UNDEF 無法歸零。',
        outOfSpecNote: '提醒：1+2 顯示 NaN 並不違反本關規格，因為 PM 沒要求算 1+2！',
        createCalculator: createLevel1Build1,
      },
      {
        id: 's1-b2',
        version: 'Build v0.2 (Hotfix)',
        rdNote: '「抱歉忘記轉型態跟綁 C 鍵了！已緊急熱修，請 QA 再測！」',
        failingSpecIds: [],
        bugSummary: '完全符合 Sprint 01 所有規格！（雖然 1+2 還是 NaN，但規格沒寫！）',
        outOfSpecNote: '1+2=NaN 是正常現象！PM 規格書只要求 1+1=2，此版本完全合規！',
        createCalculator: createLevel1Build2,
      },
    ],
    clearMessage: 'MVP 順利上線！投資人只按了 1+1=2 就鼓掌簽約了。但隔天客戶自己按了 1+2…',
  },
  {
    levelNumber: 2,
    sprintName: 'SPRINT 02 · 個位數加法',
    subtitle: '客戶在發表會按出 NaN 了',
    pmSender: 'PM 阿凱',
    pmMessage:
      '「昨晚客戶按 1+2 跳出 NaN 超尷尬！這次規格補齊：要支援任意兩個『個位數 (0–9)』相加，合法加法絕對不准再出現 NaN 或 undefined！」',
    timeLimitSec: 135,
    specs: [
      {
        id: 'SPEC-201',
        code: 'SPEC-201',
        title: '任意個位數加法',
        detail: '支援 0–9 任意兩位數字相加（含進位，例如 1+2=3、7+8=15）',
      },
      {
        id: 'SPEC-202',
        code: 'SPEC-202',
        title: '禁用 NaN / undefined',
        detail: '所有合法個位數輸入與加法過程不得出現 NaN 或 undefined',
      },
      {
        id: 'SPEC-203',
        code: 'SPEC-203',
        title: '清除與連續重算',
        detail: '算出結果後按 C 歸零，可立即計算下一組加法',
      },
      {
        id: 'SPEC-204',
        code: 'SPEC-204',
        title: '0–9 全數字鍵有效',
        detail: '包含 0 在內的所有數字鍵都必須能正常輸入顯示',
      },
    ],
    builds: [
      {
        id: 's2-b1',
        version: 'Build v0.3',
        rdNote: '「我用查表法補上個位數加法了，1+2 沒問題，快幫我過！」',
        failingSpecIds: ['SPEC-201', 'SPEC-202', 'SPEC-204'],
        bugSummary: '和超過 9 的進位加法（如 7+8）顯示 NaN，且按「0」鍵竟跳出 undefined！',
        outOfSpecNote: '注意：本關尚未要求減法、乘法或多位數運算。',
        createCalculator: createLevel2Build1,
      },
      {
        id: 's2-b2',
        version: 'Build v0.4 (Hotfix)',
        rdNote: '「好啦好啦，我改成真正用 Number 相加了，0 也修好了！」',
        failingSpecIds: [],
        bugSummary: '所有個位數 (0–9) 加法、進位與清除皆通過驗證！',
        outOfSpecNote: '減法或乘除法顯示 undefined 屬於未定義需求，不構成退件理由。',
        createCalculator: createLevel2Build2,
      },
    ],
    clearMessage: 'Sprint 02 過關！客戶終於能順利算出 7+8=15，但他們接著問：為什麼不能乘除？',
  },
  {
    levelNumber: 3,
    sprintName: 'SPRINT 03 · 四則與防呆',
    subtitle: '正式上架前的魔鬼測試',
    pmSender: 'PM 阿凱',
    pmMessage:
      '「下週要上商店！需要完整多位數四則運算 (+ - × ÷)、小數點精度 (0.1+0.2=0.3)、除以零顯示 ERR: DIV/0，還有 ⌫ 單字元退格鍵！」',
    timeLimitSec: 160,
    specs: [
      {
        id: 'SPEC-301',
        code: 'SPEC-301',
        title: '多位數四則運算',
        detail: '支援多位數的 +、-、×、÷ 運算，四種運算皆須正確',
      },
      {
        id: 'SPEC-302',
        code: 'SPEC-302',
        title: '小數點浮點精度',
        detail: '支援小數輸入，且 0.1 + 0.2 須精準顯示 0.3（不可出現長尾誤差）',
      },
      {
        id: 'SPEC-303',
        code: 'SPEC-303',
        title: '除以零防護訊息',
        detail: '任何數 ÷ 0 必須顯示 ERR: DIV/0（不可出現 Infinity 或 NaN）',
      },
      {
        id: 'SPEC-304',
        code: 'SPEC-304',
        title: '退格鍵 (⌫) 單字刪除',
        detail: '按下 ⌫ 只刪除最後一位數字（如 123 → 12），不可整行清空',
      },
      {
        id: 'SPEC-305',
        code: 'SPEC-305',
        title: '清除鍵 (C) 錯誤恢復',
        detail: '無論計算或錯誤狀態，按 C 皆須能恢復為 0',
      },
    ],
    builds: [
      {
        id: 's3-b1',
        version: 'Build v0.5',
        rdNote: '「時間很趕，我直接套 JavaScript 原生運算，四則都能算啦！」',
        failingSpecIds: ['SPEC-302', 'SPEC-303', 'SPEC-304'],
        bugSummary: '0.1+0.2 出現 0.30000000000000004、÷0 顯示 Infinity、且 ⌫ 鍵直接整行清空！',
        createCalculator: () =>
          createConfigurableCalculator({
            statusTag: 'v0.5 · 原生直出版',
            rawFloatPrecision: true,
            rawDivZero: true,
            backspaceWipesAll: true,
          }),
      },
      {
        id: 's3-b2',
        version: 'Build v0.6 (Hotfix)',
        rdNote: '「小數精度、DIV/0 跟 ⌫ 都修完了！趕快測完讓我去睡覺！」',
        failingSpecIds: ['SPEC-301'],
        bugSummary: '回歸 Bug (Regression)！修好上述問題時，乘法 × 被改壞成了加法（如 12 × 3 = 15）！',
        createCalculator: () =>
          createConfigurableCalculator({
            statusTag: 'v0.6 · 熱修版(注意回歸)',
            rawFloatPrecision: false,
            rawDivZero: false,
            backspaceWipesAll: false,
            brokenMultiplyAdds: true,
          }),
      },
      {
        id: 's3-b3',
        version: 'Build v0.7 (RC1)',
        rdNote: '「手滑把 * 寫成 + 了…這次全部重測完畢，請 QA 大大驗收！」',
        failingSpecIds: [],
        bugSummary: '四則運算、小數精度、DIV/0 防護、退格與清除全數正常！',
        createCalculator: () =>
          createConfigurableCalculator({
            statusTag: 'v0.7 · 候選發布版',
          }),
      },
    ],
    clearMessage: '太神啦！你成功攔下了「熱修改壞乘法」的經典回歸 Bug，救了商店評價！',
  },
  {
    levelNumber: 4,
    sprintName: 'SPRINT 04 · 壓哨終極版',
    subtitle: '距離 BeforeDeadLine 只剩最後一小時',
    pmSender: 'PM 阿凱',
    pmMessage:
      '「老闆臨時加碼商務功能：正負號切換 (±)、百分比 (%)、以及按 = 後直接接運算子連算！請確保新功能正確且舊有四則防呆完全沒壞！」',
    timeLimitSec: 180,
    specs: [
      {
        id: 'SPEC-401',
        code: 'SPEC-401',
        title: '正負號切換 (±)',
        detail: '按下 ± 可正確反轉當前數字正負（例如 5 ↔ -5）',
      },
      {
        id: 'SPEC-402',
        code: 'SPEC-402',
        title: '百分比轉換 (%)',
        detail: '按下 % 可將數值轉為百分比例（例如 50 % → 0.5）',
      },
      {
        id: 'SPEC-403',
        code: 'SPEC-403',
        title: '等號後接續運算',
        detail: '按 = 算出結果後，直接按 + - × ÷ 可沿用該結果繼續計算',
      },
      {
        id: 'SPEC-404',
        code: 'SPEC-404',
        title: '小數精度與退格 (⌫)',
        detail: '維持 0.1+0.2=0.3 與 ⌫ 單字元刪除功能不退化',
      },
      {
        id: 'SPEC-405',
        code: 'SPEC-405',
        title: '除以零與清除防護',
        detail: '÷ 0 維持顯示 ERR: DIV/0，按 C 可恢復正常',
      },
    ],
    builds: [
      {
        id: 's4-b1',
        version: 'Build v0.8',
        rdNote: '「凌晨三點趕工完成 ± 跟 % 了，眼睛快閉起來，你測測看…」',
        failingSpecIds: ['SPEC-401', 'SPEC-402'],
        bugSummary: '± 按下去變成數字後面加負號（如 5-），而 % 竟然乘以 100 而不是除以 100！',
        createCalculator: () =>
          createConfigurableCalculator({
            statusTag: 'v0.8 · 凌晨三點版',
            enableSignAndPercent: true,
            enableChainAfterEquals: true,
            brokenSignAppend: true,
            brokenPercentMul100: true,
          }),
      },
      {
        id: 's4-b2',
        version: 'Build v1.0 (Gold Master)',
        rdNote: '「喝了兩罐黑咖啡改好了！這版是真正的 v1.0 正式版！」',
        failingSpecIds: [],
        bugSummary: '所有商務功能與回歸測試全數通過，準備準時發布 v1.0！',
        createCalculator: () =>
          createConfigurableCalculator({
            statusTag: 'v1.0 · Gold Master',
            enableSignAndPercent: true,
            enableChainAfterEquals: true,
          }),
      },
    ],
    clearMessage: '奇蹟達成！計算機 App v1.0 在 Deadline 前一秒正式上架，全公司歡呼！',
  },
];
