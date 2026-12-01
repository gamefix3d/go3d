export const BOARD_THEMES = [
  { id: 'kaya', name: 'Kaya Wood', deck: 0xd9a760, frame: 0x3b2313, line: 0x2b180b },
  { id: 'obsidian', name: 'Obsidian Slate', deck: 0x1e2433, frame: 0x090b10, line: 0x64748b },
  { id: 'bamboo', name: 'Light Bamboo', deck: 0xe7d4ad, frame: 0x4a3420, line: 0x3b2a19 },
  { id: 'jade', name: 'Jade Goban', deck: 0x144534, frame: 0x081c15, line: 0x6ee7b7 },
];

export const STONE_STYLES = [
  { id: 'classic', name: 'Slate & Shell', black: 0x14151a, white: 0xf4f1ea, roughness: 0.22 },
  { id: 'gloss', name: 'Glass Stones', black: 0x0f172a, white: 0xffffff, roughness: 0.1 },
  { id: 'jade', name: 'Obsidian & Jade', black: 0x111827, white: 0xa7f3d0, roughness: 0.2 },
];

const KEY = 'go3d.themePrefs.v1';
export const getBoardTheme = (id) => BOARD_THEMES.find((t) => t.id === id) || BOARD_THEMES[0];
export const getStoneStyle = (id) => STONE_STYLES.find((s) => s.id === id) || STONE_STYLES[0];
export function loadThemePrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { boardId: getBoardTheme(p.boardId).id, stoneId: getStoneStyle(p.stoneId).id };
  } catch {
    return { boardId: BOARD_THEMES[0].id, stoneId: STONE_STYLES[0].id };
  }
}
export function saveThemePrefs(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
}
