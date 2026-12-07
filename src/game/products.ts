import { LEVELS, type LevelDefinition } from './levels';
import { MINESWEEPER_LEVELS } from './minesweeperLevels';

export interface ProductDefinition {
  id: string;
  name: string;
  englishName: string;
  icon: string;
  tagline: string;
  status: 'available' | 'coming_soon';
  levels: LevelDefinition[];
}

export const PRODUCTS: ProductDefinition[] = [
  {
    id: 'calculator',
    name: '極簡計算機',
    englishName: 'Calc-OS',
    icon: '🧮',
    tagline: '第一個產品！PM 只要它長得像計算機，RD 說規格沒寫就回 NaN。',
    status: 'available',
    levels: LEVELS,
  },
  {
    id: 'minesweeper',
    name: '經典踩地雷',
    englishName: 'Mine-Sweep',
    icon: '💣',
    tagline: '第二個產品！6×6 棋盤、插旗標記與連鎖展開，小心首步就踩雷！',
    status: 'available',
    levels: MINESWEEPER_LEVELS,
  },
  {
    id: 'pomodoro',
    name: '專注番茄鐘',
    englishName: 'Focus-25',
    icon: '🍅',
    tagline: '第三個產品籌備中：25 分鐘倒數結束時會不會直接顯示 undefined？',
    status: 'coming_soon',
    levels: [],
  },
];
