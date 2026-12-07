import { LEVELS, type LevelDefinition } from './levels';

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
    tagline: '公司第一個產品！PM 只要它長得像計算機，RD 說規格沒寫就回 NaN。',
    status: 'available',
    levels: LEVELS,
  },
  {
    id: 'todolist',
    name: '待辦清單',
    englishName: 'Todo-Flow',
    icon: '📝',
    tagline: '第二個產品企劃中：據說 RD 打算把「刪除任務」做成永久刪除帳號。',
    status: 'coming_soon',
    levels: [],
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
