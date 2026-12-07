import type { LevelDefinition } from './levels';

export interface MineCellView {
  row: number;
  col: number;
  revealed: boolean;
  flagged: boolean;
  isMine: boolean;
  display: string; // '', '1'..'8', 'NaN', '💥', '💣', '🚩'
  isError?: boolean;
}

export interface MineBoardState {
  rows: number;
  cols: number;
  statusTag: string;
  minesRemaining: number;
  status: 'playing' | 'won' | 'lost';
  notice?: string;
  cells: MineCellView[][];
}

export interface MineActionResult {
  state: MineBoardState;
  tapeExpression: string;
  tapeOutput: string;
  isError: boolean;
}

export interface MineInstance {
  getState(): MineBoardState;
  reveal(row: number, col: number): MineActionResult;
  toggleFlag(row: number, col: number): MineActionResult;
  reset(): MineBoardState;
}

export interface MineLevelBuildConfig {
  id: string;
  version: string;
  rdNote: string;
  failingSpecIds: string[];
  bugSummary: string;
  outOfSpecNote?: string;
  quirks: MineQuirks;
}

interface MineQuirks {
  statusTag: string;
  /** Initial mine coordinates [row, col] on a 6x6 board */
  mines: Array<[number, number]>;
  /** Adjacent safe cells show NaN instead of count */
  adjacentShowsNaN?: boolean;
  /** Clicking a mine shows 💥 but does NOT lock board to 'lost' */
  noLockOnMine?: boolean;
  /** Flagging is undefined (out of spec in Day 1) */
  flagsUndefined?: boolean;
  /** Flagging works visually but counter stays frozen */
  frozenMineCounter?: boolean;
  /** Left-clicking a flagged cell still reveals it */
  flagsNotProtected?: boolean;
  /** Clicking a 0 cell does NOT flood-fill neighbors */
  noFloodFill?: boolean;
  /** First click is NOT protected if it lands on a mine */
  allowFirstClickMine?: boolean;
  /** Revealing all safe cells fails to trigger 'won' */
  brokenWinCheck?: boolean;
}

const ROWS = 6;
const COLS = 6;

function createMineEngine(quirks: MineQuirks): MineInstance {
  let mineSet = new Set<string>();
  let revealed: boolean[][] = [];
  let flagged: boolean[][] = [];
  let status: 'playing' | 'won' | 'lost' = 'playing';
  let firstClickDone = false;
  let notice: string | undefined;

  const keyOf = (r: number, c: number) => `${r},${c}`;

  const init = () => {
    mineSet = new Set(quirks.mines.map(([r, c]) => keyOf(r, c)));
    revealed = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    flagged = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    status = 'playing';
    firstClickDone = false;
    notice = undefined;
  };

  init();

  const countAdjMines = (r: number, c: number): number => {
    let count = 0;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && mineSet.has(keyOf(nr, nc))) {
          count += 1;
        }
      }
    }
    return count;
  };

  const countFlags = (): number => {
    let n = 0;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (flagged[r][c]) n += 1;
      }
    }
    return n;
  };

  const checkWin = (): boolean => {
    if (quirks.brokenWinCheck) return false;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (!mineSet.has(keyOf(r, c)) && !revealed[r][c]) {
          return false;
        }
      }
    }
    return true;
  };

  const relocateMineAwayFrom = (safeR: number, safeC: number) => {
    const k = keyOf(safeR, safeC);
    if (!mineSet.has(k)) return;
    mineSet.delete(k);
    for (let r = ROWS - 1; r >= 0; r -= 1) {
      for (let c = COLS - 1; c >= 0; c -= 1) {
        const cand = keyOf(r, c);
        if (cand !== k && !mineSet.has(cand)) {
          mineSet.add(cand);
          return;
        }
      }
    }
  };

  const floodReveal = (startR: number, startC: number) => {
    const queue: Array<[number, number]> = [[startR, startC]];
    const seen = new Set<string>([keyOf(startR, startC)]);

    while (queue.length > 0) {
      const [r, c] = queue.shift()!;
      if (flagged[r][c] || mineSet.has(keyOf(r, c))) continue;
      revealed[r][c] = true;
      const adj = countAdjMines(r, c);
      if (adj === 0 && !quirks.noFloodFill) {
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            const nk = keyOf(nr, nc);
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !seen.has(nk) && !revealed[nr][nc]) {
              seen.add(nk);
              queue.push([nr, nc]);
            }
          }
        }
      }
    }
  };

  const getState = (): MineBoardState => {
    const cells: MineCellView[][] = [];
    for (let r = 0; r < ROWS; r += 1) {
      const rowCells: MineCellView[] = [];
      for (let c = 0; c < COLS; c += 1) {
        const isMine = mineSet.has(keyOf(r, c));
        const isRev = revealed[r][c];
        const isFlag = flagged[r][c];
        let display = '';
        let isError = false;

        if (isRev) {
          if (isMine) {
            display = '💥';
            isError = true;
          } else {
            const adj = countAdjMines(r, c);
            if (quirks.adjacentShowsNaN && adj > 0) {
              display = 'NaN';
              isError = true;
            } else {
              display = adj === 0 ? '' : String(adj);
            }
          }
        } else if (status === 'lost' && isMine) {
          display = '💣';
        } else if (isFlag) {
          display = '🚩';
        }

        rowCells.push({
          row: r,
          col: c,
          revealed: isRev,
          flagged: isFlag,
          isMine,
          display,
          isError,
        });
      }
      cells.push(rowCells);
    }

    const minesRemaining = quirks.frozenMineCounter
      ? mineSet.size
      : mineSet.size - countFlags();

    return {
      rows: ROWS,
      cols: COLS,
      statusTag: quirks.statusTag,
      minesRemaining,
      status,
      notice,
      cells,
    };
  };

  return {
    getState,
    reset() {
      init();
      return getState();
    },
    reveal(row: number, col: number): MineActionResult {
      notice = undefined;
      if (status !== 'playing') {
        return {
          state: getState(),
          tapeExpression: `點擊 (${row},${col})`,
          tapeOutput: status === 'won' ? '已勝利鎖定' : '已結束鎖定',
          isError: false,
        };
      }

      if (flagged[row][col] && !quirks.flagsNotProtected) {
        return {
          state: getState(),
          tapeExpression: `點擊 (${row},${col})`,
          tapeOutput: '🚩 保護中',
          isError: false,
        };
      }

      if (revealed[row][col]) {
        return {
          state: getState(),
          tapeExpression: `點擊 (${row},${col})`,
          tapeOutput: '已翻開',
          isError: false,
        };
      }

      if (!firstClickDone) {
        firstClickDone = true;
        if (!quirks.allowFirstClickMine && mineSet.has(keyOf(row, col))) {
          relocateMineAwayFrom(row, col);
        }
      }

      if (mineSet.has(keyOf(row, col))) {
        revealed[row][col] = true;
        if (!quirks.noLockOnMine) {
          status = 'lost';
        }
        return {
          state: getState(),
          tapeExpression: `翻開 (${row},${col})`,
          tapeOutput: '💥 BOOM!',
          isError: true,
        };
      }

      floodReveal(row, col);
      const adj = countAdjMines(row, col);
      const cellText = quirks.adjacentShowsNaN && adj > 0 ? 'NaN' : String(adj);

      if (checkWin()) {
        status = 'won';
        return {
          state: getState(),
          tapeExpression: `翻開 (${row},${col})`,
          tapeOutput: `${cellText} · 😎 WIN!`,
          isError: false,
        };
      }

      return {
        state: getState(),
        tapeExpression: `翻開 (${row},${col})`,
        tapeOutput: cellText,
        isError: Boolean(quirks.adjacentShowsNaN && adj > 0),
      };
    },
    toggleFlag(row: number, col: number): MineActionResult {
      if (quirks.flagsUndefined) {
        notice = 'undefined: 規格未要求插旗';
        return {
          state: getState(),
          tapeExpression: `插旗 (${row},${col})`,
          tapeOutput: 'undefined',
          isError: true,
        };
      }
      notice = undefined;
      if (status !== 'playing' || revealed[row][col]) {
        return {
          state: getState(),
          tapeExpression: `插旗 (${row},${col})`,
          tapeOutput: '無效操作',
          isError: false,
        };
      }
      flagged[row][col] = !flagged[row][col];
      return {
        state: getState(),
        tapeExpression: `插旗 (${row},${col})`,
        tapeOutput: flagged[row][col] ? '🚩 插旗' : '拔除旗幟',
        isError: false,
      };
    },
  };
}

// Fixed 6x6 mine layouts for clean, deterministic QA testing
const DAY1_MINES: Array<[number, number]> = [
  [0, 1],
  [2, 2],
  [4, 4],
];

const DAY2_MINES: Array<[number, number]> = [
  [0, 1],
  [1, 3],
  [3, 0],
  [4, 4],
];

const DAY3_MINES: Array<[number, number]> = [
  [0, 0], // Right on (0,0) to expose missing first-click protection!
  [1, 4],
  [3, 2],
  [4, 5],
  [5, 1],
];

export const MINESWEEPER_ENGINES = new Map<string, () => MineInstance>([
  [
    'ms-s1-b1',
    () =>
      createMineEngine({
        statusTag: 'v0.1 · 緊急初版',
        mines: DAY1_MINES,
        adjacentShowsNaN: true,
        noLockOnMine: true,
        flagsUndefined: true,
        noFloodFill: true,
        allowFirstClickMine: true,
      }),
  ],
  [
    'ms-s1-b2',
    () =>
      createMineEngine({
        statusTag: 'v0.2 · MVP 修正版',
        mines: DAY1_MINES,
        flagsUndefined: true,
        noFloodFill: true,
        allowFirstClickMine: true,
      }),
  ],
  [
    'ms-s2-b1',
    () =>
      createMineEngine({
        statusTag: 'v0.3 · 插旗初版',
        mines: DAY2_MINES,
        frozenMineCounter: true,
        flagsNotProtected: true,
        noFloodFill: true,
        allowFirstClickMine: true,
      }),
  ],
  [
    'ms-s2-b2',
    () =>
      createMineEngine({
        statusTag: 'v0.4 · 插旗修正版',
        mines: DAY2_MINES,
        noFloodFill: true,
        allowFirstClickMine: true,
      }),
  ],
  [
    'ms-s3-b1',
    () =>
      createMineEngine({
        statusTag: 'v0.5 · 展開與保護初版',
        mines: DAY3_MINES,
        noFloodFill: true,
        allowFirstClickMine: true,
      }),
  ],
  [
    'ms-s3-b2',
    () =>
      createMineEngine({
        statusTag: 'v0.6 · 熱修版(注意回歸)',
        mines: DAY3_MINES,
        brokenWinCheck: true,
      }),
  ],
  [
    'ms-s3-b3',
    () =>
      createMineEngine({
        statusTag: 'v0.7 · 正式版 Gold',
        mines: DAY3_MINES,
      }),
  ],
]);

// Placeholder calculator factory so LevelDefinition type stays unified
const NOOP_CALC = () => ({
  press: () => ({ expression: '', display: '0', statusTag: '', isError: false }),
  getState: () => ({ expression: '', display: '0', statusTag: '', isError: false }),
  reset: () => ({ expression: '', display: '0', statusTag: '', isError: false }),
});

export const MINESWEEPER_LEVELS: LevelDefinition[] = [
  {
    levelNumber: 1,
    sprintName: 'SPRINT 01 · MVP 棋盤',
    subtitle: '先長出 6×6 踩地雷',
    pmSender: 'PM 阿凱',
    pmMessage:
      '「公司第二款 App 做踩地雷！MVP 只要有 6×6 棋盤、翻開安全格顯示周圍地雷數、踩雷顯示 💥 並結束遊戲，還有 🙂 重來鈕就好！」',
    timeLimitSec: 120,
    specs: [
      {
        id: 'MS-101',
        code: 'MS-101',
        title: '6×6 棋盤與重來鈕',
        detail: '具備 6×6 方格棋盤與上方 🙂 重置按鈕',
      },
      {
        id: 'MS-102',
        code: 'MS-102',
        title: '安全格顯示地雷數',
        detail: '翻開非地雷格需正確顯示周圍地雷數量（不可出現 NaN）',
      },
      {
        id: 'MS-103',
        code: 'MS-103',
        title: '踩雷結束並鎖定',
        detail: '踩到地雷需顯示 💥，且結束後不可再繼續翻開其他格',
      },
      {
        id: 'MS-104',
        code: 'MS-104',
        title: '重置按鈕 (🙂)',
        detail: '點擊上方 🙂 / 😵 按鈕可重新開始一局',
      },
    ],
    builds: [
      {
        id: 'ms-s1-b1',
        version: 'Build v0.1',
        rdNote: '「6×6 做好了！至於插旗規格沒寫，所以點插旗會回 undefined 喔。」',
        failingSpecIds: ['MS-102', 'MS-103'],
        bugSummary: '鄰近地雷的安全格顯示 NaN，而且踩雷 💥 後竟然還能繼續點格子！',
        outOfSpecNote: '提醒：插旗顯示 undefined 不算 Bug，因為本關規格尚未要求插旗！',
        createCalculator: NOOP_CALC,
      },
      {
        id: 'ms-s1-b2',
        version: 'Build v0.2 (Hotfix)',
        rdNote: '「忘記初始化 count=0 跟鎖定盤面了…已修好，請驗收！」',
        failingSpecIds: [],
        bugSummary: 'MVP 棋盤、數字顯示、踩雷鎖定與重置全數符合規格！',
        outOfSpecNote: '插旗顯示 undefined 屬於未定義需求，此版本完全合規！',
        createCalculator: NOOP_CALC,
      },
    ],
    clearMessage: 'MVP 順利驗收！但玩家馬上敲碗：為什麼不能插旗標記地雷？',
  },
  {
    levelNumber: 2,
    sprintName: 'SPRINT 02 · 插旗與勝利',
    subtitle: '加入 🚩 標記與 😎 勝利判定',
    pmSender: 'PM 阿凱',
    pmMessage:
      '「這次補齊插旗功能（右鍵或切換 🚩 插旗模式）、地雷計數器隨插旗減少、插旗格不可誤點翻開，且所有安全格都翻開時要顯示 😎 勝利！」',
    timeLimitSec: 150,
    specs: [
      {
        id: 'MS-201',
        code: 'MS-201',
        title: '插旗標記 (🚩)',
        detail: '右鍵或切換「🚩 插旗」模式可對未翻開格插旗／拔旗',
      },
      {
        id: 'MS-202',
        code: 'MS-202',
        title: '剩餘地雷計數器',
        detail: '插旗時上方 💣 計數需減 1，拔旗時加 1',
      },
      {
        id: 'MS-203',
        code: 'MS-203',
        title: '勝利判定 (😎)',
        detail: '翻開所有非地雷格後顯示 😎 勝利並鎖定盤面',
      },
      {
        id: 'MS-204',
        code: 'MS-204',
        title: '旗幟防誤點保護',
        detail: '已插旗 🚩 的格子在翻開模式下不可被直接翻開',
      },
    ],
    builds: [
      {
        id: 'ms-s2-b1',
        version: 'Build v0.3',
        rdNote: '「插旗功能與勝利判定已上線！但空白格自動展開還沒要求我先不做喔。」',
        failingSpecIds: ['MS-202', 'MS-204'],
        bugSummary: '插旗後 💣 計數器完全不會減少，而且已插旗的格子左鍵點下去還是直接翻開了！',
        createCalculator: NOOP_CALC,
      },
      {
        id: 'ms-s2-b2',
        version: 'Build v0.4 (Hotfix)',
        rdNote: '「補上計數扣減跟 flag 鎖定判斷了，再幫我看一下！」',
        failingSpecIds: [],
        bugSummary: '插旗標記、計數器、旗幟保護與勝利判定全數正常！',
        createCalculator: NOOP_CALC,
      },
    ],
    clearMessage: 'Sprint 02 通過！玩家終於能安心插旗，但接著抱怨點空白格點到手痠…',
  },
  {
    levelNumber: 3,
    sprintName: 'SPRINT 03 · 連鎖展開與首步保護',
    subtitle: '正式上架前的最後一哩路',
    pmSender: 'PM 阿凱',
    pmMessage:
      '「正式版一定要有：點到 0 空白格自動連鎖展開周圍安全區，而且第一下絕對不能踩雷（首步保護），同時維持插旗與勝負功能不退化！」',
    timeLimitSec: 180,
    specs: [
      {
        id: 'MS-301',
        code: 'MS-301',
        title: '空白格連鎖展開',
        detail: '點開空白格 (0) 時需自動連鎖展開相鄰安全區域',
      },
      {
        id: 'MS-302',
        code: 'MS-302',
        title: '首步安全保護',
        detail: '每局第一下點擊（例如試點左上角 (0,0)）絕對不會踩雷',
      },
      {
        id: 'MS-303',
        code: 'MS-303',
        title: '插旗與計數維持',
        detail: '插旗標記、旗幟保護與 💣 計數器維持正常',
      },
      {
        id: 'MS-304',
        code: 'MS-304',
        title: '勝負與重置正常',
        detail: '翻開全部安全格觸發 😎 勝利、踩雷 💥 鎖定、🙂 重置正常',
      },
    ],
    builds: [
      {
        id: 'ms-s3-b1',
        version: 'Build v0.5',
        rdNote: '「趕著下班，我把介面接好了…應該都有展開跟保護吧？」',
        failingSpecIds: ['MS-301', 'MS-302'],
        bugSummary: '點開空白格沒有連鎖展開，而且第一下點左上角 (0,0) 直接踩雷爆炸！',
        createCalculator: NOOP_CALC,
      },
      {
        id: 'ms-s3-b2',
        version: 'Build v0.6 (Hotfix)',
        rdNote: '「Flood-fill 跟首步移雷都寫好了！這次絕對沒問題！」',
        failingSpecIds: ['MS-304'],
        bugSummary: '回歸 Bug！把全部安全格都翻開後，竟然沒有觸發 😎 勝利！',
        createCalculator: NOOP_CALC,
      },
      {
        id: 'ms-s3-b3',
        version: 'Build v0.7 (Gold Master)',
        rdNote: '「剛剛 win check 不小心 return false 了…已修正，正式版奉上！」',
        failingSpecIds: [],
        bugSummary: '連鎖展開、首步保護、插旗與勝負判定全數完美通過！',
        createCalculator: NOOP_CALC,
      },
    ],
    clearMessage: '大功告成！《經典踩地雷》正式上架，全公司準備慶功！',
  },
];
