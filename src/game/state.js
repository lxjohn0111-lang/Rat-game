// Persistent progression (saved via the CrazyGames data module / localStorage)
import { CG } from '../sdk/crazy.js';
import { CREW, DEBT_TOTAL, MILESTONES, OUTFITS } from './data.js';

const KEY = 'crookedcrew_save_v1';

export function defaultState() {
  return {
    v: 1,
    cash: 0,
    debtPaid: 0,
    debt: DEBT_TOTAL,
    day: 1,
    owned: ['gus', 'tina'],
    team: ['gus', 'tina'],
    jailed: {},
    licenses: {},
    truckLevel: 0,
    truckColor: 0xd63031,
    trucksOwned: [0],
    upgrades: { engine: 0, springs: 0, horn: 0 },
    outfits: {},
    outfitsOwned: [0],
    districts: ['suburbs'],
    milestones: 0,
    jobsDone: 0,
    jobsFailed: 0,
    bestHaul: 0,
    totalStolen: 0,
    itemsStolen: 0,
    itemsBroken: 0,
    timesBusted: 0,
    tutorial: true,
    takeover: false,
    isBoss: false,
    streak: 0,
    lastDay: '',
    settings: { sens: 1, vol: 0.8, music: 0.55, quality: 'auto', invert: false, fov: 74 },
    seenEvents: [],
    nextJobSeed: 1,
    recruitable: [],
  };
}

export class Store {
  constructor() { this.s = defaultState(); }
  load() {
    try {
      const raw = CG.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        const def = defaultState();
        this.s = { ...def, ...d, settings: { ...def.settings, ...(d.settings || {}) }, upgrades: { ...def.upgrades, ...(d.upgrades || {}) } };
        return true;
      }
    } catch (e) { console.warn('save load failed', e); }
    return false;
  }
  save() { try { CG.setItem(KEY, JSON.stringify(this.s)); } catch (e) { console.warn('save failed', e); } }
  reset() { this.s = defaultState(); CG.removeItem(KEY); }
  get debtLeft() { return Math.max(0, this.s.debt - this.s.debtPaid); }
  nextMilestone() { return MILESTONES[this.s.milestones] || null; }
  // apply debt payment and return newly reached milestones
  payDebt(amount) {
    const s = this.s;
    s.debtPaid = Math.min(s.debt, s.debtPaid + amount);
    const reached = [];
    while (s.milestones < MILESTONES.length && s.debtPaid >= MILESTONES[s.milestones].at) {
      const m = MILESTONES[s.milestones];
      s.milestones++;
      reached.push(m);
      const u = m.unlock;
      if (u.district && !s.districts.includes(u.district)) s.districts.push(u.district);
      if (u.recruit && !s.recruitable.includes(u.recruit)) s.recruitable.push(u.recruit);
      if (u.takeover) s.takeover = true;
      if (u.truck != null && !s.truckUnlock?.includes(u.truck)) (s.truckUnlock = s.truckUnlock || []).push(u.truck);
    }
    return reached;
  }
  completion() { return Math.min(100, (this.s.debtPaid / this.s.debt) * 92 + (this.s.isBoss ? 8 : 0)); }
  license(id) { return this.s.licenses[id] ?? CREW[id].license; }
  outfitLook(id) { const o = this.s.outfits[id] ?? 0; return o ? `${id}@${o}` : id; }
  outfit(i) { return OUTFITS[i]; }
}
