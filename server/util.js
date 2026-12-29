// Little bits of math that several of the rules need. Yaw 0 faces north (-z).
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
export const turn = (from, to, most) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-most, Math.min(most, d));
};
export const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
export const round = (n) => Math.round(n * 100) / 100;
