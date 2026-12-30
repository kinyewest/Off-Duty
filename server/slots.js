// The 5 save slots: one small file each, in a folder on this PC.
// A new save is written next to the old one first and swapped in after that. If the PC dies in the middle of it, or
// the disk is full, the save before it is still there.
import fs from 'node:fs';
import path from 'node:path';
import { SAVE } from '../shared/config.js';
import { tidySave } from './saves.js';

export class Slots {
  constructor(folder) { this.folder = folder; }
  file(slot, end = 'json') { return path.join(this.folder, `save-${slot}.${end}`); }
  good(slot) { return Number.isInteger(slot) && slot >= 1 && slot <= SAVE.slots; }

  // The save in a slot, or null if it's empty. `newer` means a newer Off Duty made it, so we'd better leave it alone.
  read(slot) {
    for (const end of ['json', 'bak']) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.file(slot, end), 'utf8'));
        if (raw?.v > SAVE.version) return { newer: true };
        const save = tidySave(raw);
        if (save) return save;
      } catch { /* not there, or broken: try the one before it */ }
    }
    return null;
  }

  // What the menu shows
  list() {
    return Array.from({ length: SAVE.slots }, (_, i) => {
      const d = this.read(i + 1);
      if (!d || d.newer) return d;
      const me = d.people.find((o) => o.name.toLowerCase() === d.host) || d.people[0], loose = (me?.evidence || []).reduce((sum, i) => sum + (i.amount || 0), 0);
      return { day: d.day, clock: d.clock, saved: d.saved, cash: me ? me.cash + loose : 0, who: [me, ...d.people.filter((o) => o !== me)].filter(Boolean).map((o) => o.name) };
    });
  }

  // False if it didn't work
  write(slot, save) {
    const file = this.file(slot), fresh = this.file(slot, 'new');
    try {
      fs.mkdirSync(this.folder, { recursive: true });
      fs.writeFileSync(fresh, JSON.stringify(save));
      if (fs.existsSync(file)) fs.renameSync(file, this.file(slot, 'bak'));
      fs.renameSync(fresh, file);
      return true;
    } catch {
      try { fs.rmSync(fresh, { force: true }); } catch { /* it never got that far */ }
      return false;
    }
  }

  erase(slot) { for (const end of ['json', 'bak', 'new']) fs.rmSync(this.file(slot, end), { force: true }); }
}
