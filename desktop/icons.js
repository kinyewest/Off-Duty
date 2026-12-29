// The Off Duty icons on your desktop and in the Start menu. Only made if you say yes in the game's menu.
import fs from 'node:fs';
import path from 'node:path';

const NAME = 'Off Duty.lnk';
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const link = (exe) => ({ target: exe, cwd: path.dirname(exe), description: 'Off-duty cops causing problems in Tipsy City' });

// `shell` is Electron's. Gives back whether every icon was made.
export function addIcons(shell, places, exe) {
  return places.map((dir) => shell.writeShortcutLink(path.join(dir, NAME), 'create', link(exe))).every(Boolean);
}

// A new version usually lives in a new folder, so point the icons at whichever one you opened last.
// Icons you deleted stay deleted.
export function fixIcons(shell, places, exe) {
  for (const dir of places) {
    const file = path.join(dir, NAME);
    if (!fs.existsSync(file)) continue;
    try { if (same(shell.readShortcutLink(file).target, exe)) continue; } catch { /* broken, so make it again */ }
    shell.writeShortcutLink(file, 'replace', link(exe));
  }
}
