// Minimal in-game HUD (DOM): crosshair + context prompt, objective card, gang cash + debt goal, heat, crew strip,
// ability button, toasts/alerts, world markers, phone-call subtitles.
import * as THREE from 'three';
import { CREW, DEBT_TOTAL, MILESTONES } from '../game/data.js';

const ABIL_ICON = { shove: '💥', pick: '🔓', pack: '📦', charge: '🐂', gas: '💨', dash: '⚡', grapple: '🪝', emp: '📡' };
const ABIL_NAME = { shove: 'SHOVE', pick: 'QUICK PICK', pack: 'PACK IT', charge: 'CHARGE', gas: 'STINK BOMB', dash: 'DASH', grapple: 'GRAPPLE', emp: 'EMP' };
export { ABIL_ICON, ABIL_NAME };
const MODE_ICON = { follow: '👣', help: '🤝', wait: '✋', ride: '🚚', busted: '⛓', player: '' };
const _p = new THREE.Vector3(), _c = new THREE.Vector3();
export const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');
// a key hint: the key on desktop, the on-screen button's name on touch screens
const TOUCH_KEY = { E: 'USE', LMB: 'GRAB', RMB: 'THROW', TAB: 'TAP FACE', Q: 'SKILL', F: 'TAP YOU', SPACE: 'BRAKE', H: 'HORN', R: 'FLIP', Enter: 'TAP' };
export const isTouch = () => document.body.classList.contains('touch');
export const K = (k) => `<span class="key m">${isTouch() ? TOUCH_KEY[k] ?? k : k}</span>`;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export class HUD {
  constructor(game) {
    this.game = game;
    const root = (this.root = el('div', ''));
    root.id = 'hud';
    document.getElementById('ui').appendChild(root);
    this.xh = root.appendChild(el('div', 'xh'));
    this.promptEl = root.appendChild(el('div', 'prompt'));
    this.ringEl = root.appendChild(el('div', 'ring', '<svg viewBox="0 0 74 74"><circle class="bg" cx="37" cy="37" r="30"/><circle class="fg" cx="37" cy="37" r="30" stroke-dasharray="188.5" stroke-dashoffset="188.5"/></svg><div class="ic">🔒</div>'));
    this.ringFg = this.ringEl.querySelector('.fg');
    this.obj = root.appendChild(el('div', 'obj'));
    this.money = root.appendChild(el('div', 'money', `<div class="cash lil">$0</div><div class="debt"><div class="lbl"><span>DEBT TO THE DON</span><span class="gold">$1,000,000</span></div><div class="bar"><i></i></div><div class="next"></div></div>`));
    this.cashEl = this.money.querySelector('.cash');
    this.debtLbl = this.money.querySelector('.debt .gold');
    this.debtBar = this.money.querySelector('.debt .bar i');
    this.debtNext = this.money.querySelector('.debt .next');
    const bar = this.money.querySelector('.debt .bar');
    for (const m of MILESTONES) { const s = el('s'); s.style.left = (m.at / DEBT_TOTAL) * 100 + '%'; bar.appendChild(s); }
    this.heatEl = root.appendChild(el('div', 'heat', '<span class="ico">🚨</span><div class="bar"><i></i></div><span class="lbl">HEAT</span>'));
    this.heatBar = this.heatEl.querySelector('i');
    this.crewEl = root.appendChild(el('div', 'crew'));
    this.abil = root.appendChild(el('div', 'abil', '<div class="c"><div class="cd"></div><span class="ico"></span></div><div class="n"></div><span class="key kq">Q</span>'));
    this.abilC = this.abil.querySelector('.c');
    this.drive = root.appendChild(el('div', 'drive hidden'));
    this.toasts = root.appendChild(el('div', 'toasts'));
    this.mkLayer = root.appendChild(el('div', ''));
    this.nextEl = root.appendChild(el('div', 'nxt hidden', '<span class="tag">NEXT</span><span class="t"></span>'));
    this.nextT = this.nextEl.querySelector('.t');
    this.nextSeen = false; this.nextText = '';
    this.ctp = root.appendChild(el('div', 'ctp hidden', 'CLICK TO PLAY<small>WASD move · Mouse look · LMB grab · E interact</small>'));
    this.cur = null;
    this.markers = new Map();
    this.seen = new Set();
    this.lastPrompt = '';
    this.cashShown = -1; this.cashTarget = 0;
    this.heatShown = 0;
    this.callEl = null;
    this.wasReady = true;
    this.waypoints = [];
    this.fit();
    window.addEventListener('resize', () => this.fit());
  }
  // the HUD shrinks on small windows and phones
  fit() {
    const k = Math.max(0.6, Math.min(1, Math.min(innerWidth / 1280, innerHeight / 720) * 1.12));
    this.hsK = k;
    document.documentElement.style.setProperty('--hs', k.toFixed(3));
    this.hs = k;
  }
  setVisible(on) { this.root.classList.toggle('off', !on); }
  touchChanged() {
    this.ctp.innerHTML = 'TAP TO PLAY<small>Left thumb: move · Right thumb: look</small>';
    this.driveKey = null;
    if (this.game.crew?.members.length) this.crewChanged();
  }
  // ---------------- prompt ----------------
  prompt(p) {
    this.cur = p;
    let html = '';
    let xh = '';
    if (p) {
      if (p.title) {
        const want = p.item && this.game.jobs?.isWanted(p.item) ? '<span class="want">★ WANTED</span>' : '';
        html += `<div class="title">${p.title}${p.value != null ? `<span class="val">${fmt(p.value)}</span>` : ''}${want}</div>`;
      }
      if (p.key) html += `<div class="row"><span class="key${p.key.length > 1 ? ' m' : ''}${p.hold ? ' hold' : ''}">${p.key}</span>${p.text}${p.key2 ? `&nbsp;&nbsp;<span class="key m">${p.key2}</span>${p.text2}` : ''}</div>`;
      else if (p.text) html += `<div class="row muted">${p.text}</div>`;
      if (p.sub) html += `<div class="row muted">${p.sub}</div>`;
      if (p.item) {
        const it = p.item, S = this.game.player.strength();
        const w = Math.min(5, Math.max(1, Math.ceil((it.mass / Math.max(1, S)) * 3.4)));
        const f = it.packed ? 0 : Math.round(it.fragile * 5);
        const h = Math.max(0, Math.ceil(it.integrity * 5));
        const segs = (n, k) => Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
        html += `<div class="meters"><div class="meter w"><span class="lbl">WEIGHT</span><span class="segs">${segs(w)}</span></div><div class="meter f"><span class="lbl">FRAGILE</span><span class="segs">${segs(f)}</span></div>${it.integrity < 0.999 ? `<div class="meter h"><span class="lbl">CONDITION</span><span class="segs">${segs(h)}</span></div>` : ''}</div>`;
      }
      xh = p.item ? 'hand' : 'on';
    }
    if (html !== this.lastPrompt) { this.promptEl.innerHTML = html; this.lastPrompt = html; }
    this.xh.className = 'xh ' + xh;
  }
  ring(v, pos) {
    if (v < 0) { if (this.ringOn) { this.ringEl.classList.remove('on'); this.ringOn = false; } return; }
    this.ringOn = true;
    this.ringEl.classList.add('on');
    this.ringFg.setAttribute('stroke-dashoffset', (188.5 * (1 - Math.min(1, v))).toFixed(1));
    this.ringEl.style.left = '50%'; this.ringEl.style.top = '50%';
  }
  // ---------------- messages ----------------
  toast(text, kind = 'info', dur = 2.8) {
    const t = el('div', 'toast ' + kind, text);
    this.toasts.appendChild(t);
    while (this.toasts.children.length > 4) this.toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, dur * 1000);
  }
  alert(text) {
    if (this.lastAlert === text && performance.now() - this.lastAlertT < 2500) return;
    this.lastAlert = text; this.lastAlertT = performance.now();
    const a = el('div', 'alert', text);
    this.root.appendChild(a);
    setTimeout(() => a.remove(), 2300);
  }
  big(text, sub = '', color) {
    const a = el('div', 'big', `${text}${sub ? `<small>${sub}</small>` : ''}`);
    if (color) a.style.color = color;
    this.root.appendChild(a);
    setTimeout(() => a.remove(), 3100);
  }
  float(pos, text, cls = 'plus') {
    const k = 'f' + Math.random();
    const e = el('div', 'mk float ' + cls, text);
    this.mkLayer.appendChild(e);
    const m = { e, pos: pos.clone(), key: k, float: true };
    this.markers.set(k, m);
    this.seen.add(k);
    setTimeout(() => { e.remove(); this.markers.delete(k); }, 1300);
  }
  // world marker registered every frame it should be shown
  marker(key, pos, icon, cls = '', sus = 0) {
    let m = this.markers.get(key);
    if (!m) { m = { e: el('div', 'mk'), pos: new THREE.Vector3() }; this.mkLayer.appendChild(m.e); this.markers.set(key, m); }
    m.pos.copy(pos);
    const html = icon + (cls === 'sus' || (cls === 'alert' && sus > 0 && sus < 1) ? `<div class="susbar"><i style="width:${Math.round(sus * 100)}%"></i></div>` : '');
    if (m.html !== html) { m.e.innerHTML = html; m.html = html; }
    if (m.cls !== cls) { m.e.className = 'mk ' + cls; m.cls = cls; }
    this.seen.add(key);
    return m;
  }
  waypoint(key, pos, icon, label, cls = '') {
    const m = this.marker('wp_' + key, pos, `<div class="pin"><span>${icon}</span></div>${label}`, 'way ' + cls);
    m.edge = true;
  }
  // the one-line "what now?" instruction at the top of the screen; shown for every frame it is called
  next(text) {
    if (!text) return;
    this.nextSeen = true;
    if (text === this.nextText) return;
    this.nextText = text;
    this.nextT.innerHTML = text;
    this.nextEl.classList.remove('hidden', 'pulse'); void this.nextEl.offsetWidth; this.nextEl.classList.add('pulse');
  }
  // ---------------- crew + ability ----------------
  crewChanged() {
    const g = this.game, ms = g.crew.members;
    this.crewEl.innerHTML = '';
    for (const m of ms) {
      const d = el('div', 'cm' + (m === g.crew.current ? ' cur' : '') + (m.mode === 'busted' ? ' busted' : ''));
      const url = g.portraits?.get(m.look, 'face');
      if (url) d.style.backgroundImage = `url(${url})`;
      d.innerHTML = `<span class="nm">${m.name}</span>${m !== g.crew.current && MODE_ICON[m.mode] ? `<span class="st">${MODE_ICON[m.mode]}</span>` : ''}`;
      m._hudEl = d;
      // touch: tap a face to switch to them, tap your own to make the others follow or wait
      d.addEventListener('pointerdown', (e) => {
        if (!g.input.touch || g.mode !== 'foot') return;
        e.preventDefault(); e.stopPropagation();
        if (m === g.crew.current) g.crew.toggleFollow(); else if (!g.crew.switchTo(m)) g.audio?.ui('deny');
      });
      this.crewEl.appendChild(d);
    }
    if (ms.length > 1) this.crewEl.appendChild(el('div', 'hint', isTouch() ? 'Tap a face to switch<br>Tap yours: follow / wait' : '<span class="key m">TAB</span> switch<br><span class="key m">F</span> follow / wait'));
    const cur = g.crew.current;
    if (cur) {
      this.abil.querySelector('.ico').textContent = ABIL_ICON[cur.def.ability];
      this.abil.querySelector('.n').textContent = ABIL_NAME[cur.def.ability];
    }
    this.crewModes = ms.map((m) => m.mode).join();
  }
  abilityUsed() { this.abilC.classList.remove('ready'); }
  // ---------------- objective / economy ----------------
  setObjective(o) {
    if (!o) { this.obj.innerHTML = ''; return; }
    const key = JSON.stringify(o);
    if (key === this.objKey) return;
    const pop = !this.objKey || o.pop;
    this.objKey = key;
    let h = `<div class="head">${o.head ?? 'TONIGHT'}${o.site ? `<span class="site">· ${o.site}</span>` : ''}</div>`;
    if (o.quote) h += `<div class="quote">${o.quote}</div>`;
    if (o.steps?.length) h += '<ul>' + o.steps.map((s) => `<li class="${s.done ? 'done' : s.cur ? 'cur' : ''}"><span class="bx"></span><span>${s.text}</span></li>`).join('') + '</ul>';
    if (o.haul) h += `<div class="haul"><span>IN TRUCK<b>${fmt(o.haul.truck)}</b></span><span>AT HIDEOUT<b>${fmt(o.haul.home)}</b></span></div>`;
    if (o.event) h += `<div class="event">${o.event.icon} ${o.event.title}</div>`;
    this.obj.innerHTML = h;
    if (pop) { this.obj.classList.remove('pop'); void this.obj.offsetWidth; this.obj.classList.add('pop'); }
  }
  // phone call subtitles; resolves when finished (or skipped with E/Enter)
  call(lines, who = 'DON PUDDING', avatar) {
    this.endCall();
    const c = (this.callEl = el('div', 'call', `<div class="av"></div><div><div class="who">📞 ${who}</div><div class="txt"></div><div class="skip">${isTouch() ? 'SKIP ▸▸' : '[Enter] skip'}</div></div>`));
    c.querySelector('.skip').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.input.tap('Enter'); });
    const url = avatar ?? this.game.portraits?.get('boss', 'face');
    if (url) c.querySelector('.av').style.backgroundImage = `url(${url})`;
    this.root.appendChild(c);
    const txt = c.querySelector('.txt');
    const g = this.game;
    let i = 0, ch = 0, hold = 0, last = performance.now();
    return new Promise((res) => {
      this.callRes = res;
      const tick = (now) => {
        if (this.callEl !== c) return;
        const dt = Math.min(0.1, ((now ?? performance.now()) - last) / 1000); last = now ?? performance.now();
        const line = lines[i];
        if (!line) { this.endCall(); return; }
        if (ch < line.length) {
          const before = Math.floor(ch);
          ch = Math.min(line.length, ch + dt * 55);
          while (line[Math.floor(ch) - 1] === '<' || (line.lastIndexOf('<', Math.floor(ch)) > line.lastIndexOf('>', Math.floor(ch)))) ch = Math.min(line.length, Math.floor(ch) + 1);
          txt.innerHTML = line.slice(0, Math.floor(ch));
          if (Math.floor(before / 9) !== Math.floor(ch / 9)) g.audio?.talk(0.8, 2, { vol: 0.1, gruff: 1 });
          hold = 0;
        } else { hold += dt; if (hold > 1.6 + line.length * 0.03) { i++; ch = 0; } }
        if (g.input.hits.has('Enter') || g.input.hits.has('NumpadEnter')) { if (ch < (lines[i]?.length ?? 0)) ch = lines[i].length; else { i++; ch = 0; } g.input.hits.delete('Enter'); g.input.hits.delete('NumpadEnter'); }
        this.callTick = requestAnimationFrame(tick);
      };
      tick();
    });
  }
  endCall() {
    if (this.callEl) { this.callEl.remove(); this.callEl = null; cancelAnimationFrame(this.callTick); const r = this.callRes; this.callRes = null; r && r(); }
  }
  // ---------------- per frame ----------------
  update(dt) {
    const g = this.game, st = g.store.s;
    // cash
    this.cashTarget = st.cash;
    if (this.cashShown < 0) this.cashShown = st.cash;
    if (Math.abs(this.cashShown - this.cashTarget) > 0.5) {
      this.cashShown += (this.cashTarget - this.cashShown) * Math.min(1, dt * 5);
      if (Math.abs(this.cashShown - this.cashTarget) < 1) this.cashShown = this.cashTarget;
      this.cashEl.textContent = fmt(this.cashShown);
    } else if (this.cashEl.textContent === '$0' && st.cash) this.cashEl.textContent = fmt(st.cash);
    const left = Math.max(0, st.debt - st.debtPaid);
    const dk = left + '|' + st.milestones + '|' + st.isBoss;
    if (dk !== this.debtKey) {
      this.debtKey = dk;
      this.debtLbl.textContent = st.isBoss ? 'PAID! YOU ARE THE BOSS' : fmt(left);
      this.debtBar.style.width = (st.debtPaid / st.debt) * 100 + '%';
      const nm = g.store.nextMilestone();
      this.debtNext.innerHTML = st.isBoss ? 'Millbrook is yours. Keep stealing!' : nm ? `Next unlock: <b>${nm.title}</b> at ${fmt(nm.at)} paid` : 'Steal the <b>Golden Throne</b>!';
    }
    // heat
    const heat = g.security?.site ? g.security.heat : 0;
    this.heatShown += (heat - this.heatShown) * Math.min(1, dt * 6);
    this.heatEl.style.opacity = this.heatShown > 1 ? 1 : 0;
    this.heatBar.style.width = Math.min(100, this.heatShown) + '%';
    this.heatEl.classList.toggle('hot', heat >= 100);
    this.heatEl.querySelector('.lbl').textContent = heat >= 100 ? (g.security.cops.length ? 'COPS!' : 'POLICE COMING') : 'HEAT';
    // crew strip refresh when modes change
    const modes = g.crew.members.map((m) => m.mode).join() + (g.crew.current?.id ?? '');
    if (modes !== this.crewModes2) { this.crewModes2 = modes; this.crewChanged(); }
    // ability cooldown
    const cur = g.crew.current;
    const foot = g.mode === 'foot';
    this.abil.style.display = foot && cur ? '' : 'none';
    this.crewEl.style.display = g.mode === 'drive' || foot ? '' : 'none';
    if (cur) {
      const cd = Math.max(0, cur.cd), max = g.abilities.cooldown(cur);
      this.abilC.querySelector('.cd').style.setProperty('--p', (cd > 0 ? (cd / max) * 100 : 0) + '%');
      const ready = cd <= 0;
      if (ready && !this.wasReady) { this.abilC.classList.remove('ready'); void this.abilC.offsetWidth; this.abilC.classList.add('ready'); }
      this.wasReady = ready;
    }
    // driving info
    if (g.mode === 'drive' && g.truck) {
      this.drive.classList.remove('hidden');
      const lic = g.crew.licensed(g.truck.driver);
      const s = Math.round(Math.abs(g.truck.speed) * 3.6);
      const dk2 = s + '|' + lic;
      if (dk2 !== this.driveKey) {
        this.driveKey = dk2;
        this.drive.innerHTML = `${lic ? '' : '<div class="lic">NO LICENSE! (wobbly)</div><br>'}<div class="spd">${s}<small>km/h</small></div>${isTouch() ? '' : '<span class="key m">E</span> exit &nbsp;<span class="key m">SPACE</span> brake &nbsp;<span class="key m">H</span> horn &nbsp;<span class="key m">R</span> flip'}`;
      }
    } else this.drive.classList.add('hidden');
    this.xh.style.display = foot ? '' : 'none';
    this.promptEl.style.display = foot ? '' : 'none';
    // markers: project + cull
    const cam = g.render.camera, W = innerWidth, H = innerHeight;
    // corner panels that edge pins must not cover (measured now and then, not every frame)
    const now = performance.now();
    if (!this.panelT || now - this.panelT > 600) { this.panelT = now; this.objR = this.obj.getBoundingClientRect(); this.moneyR = this.money.getBoundingClientRect(); }
    for (const [k, m] of this.markers) {
      if (!this.seen.has(k) && !m.float) { m.e.remove(); this.markers.delete(k); continue; }
      _p.copy(m.pos).project(cam);
      const behind = _p.z > 1;
      let x = (_p.x * 0.5 + 0.5) * W, y = (-_p.y * 0.5 + 0.5) * H;
      if (m.edge) {
        // off-screen pins slide along the screen edge and grow an arrow pointing the way
        const hk = this.hsK ?? 1, pad = 60 * hk, y0 = pad + 70 * hk, y1 = H - 150 * hk;
        const off = behind || x < pad || x > W - pad || y < y0 || y > y1;
        const ar = m.e.querySelector('.arr') || m.e.appendChild(el('div', 'arr'));
        if (off) {
          _c.copy(m.pos).applyMatrix4(cam.matrixWorldInverse);
          let ang = Math.atan2(-_c.y, _c.x);
          if (_c.z > 0) ang = _c.x >= 0 ? Math.max(-0.5, Math.min(0.5, ang)) : (ang > 0 ? Math.max(Math.PI - 0.5, ang) : Math.min(-Math.PI + 0.5, ang));
          // on an ellipse, so pins stay clear of the corner panels
          const cx = W / 2, cy = (y0 + y1) / 2, ea = W / 2 - pad, eb = (y1 - y0) / 2, dx = Math.cos(ang), dy = Math.sin(ang);
          const t = 1 / Math.sqrt((dx / ea) ** 2 + (dy / eb) ** 2);
          x = cx + dx * t; y = cy + dy * t;
          for (const r of [this.objR, this.moneyR]) if (r && r.height > 0 && x > r.left - 40 && x < r.right + 40 && y < r.bottom + 34) y = r.bottom + 34;
          ar.style.display = ''; ar.style.transform = `rotate(${ang.toFixed(3)}rad)`;
        } else ar.style.display = 'none';
        const d = cam.position.distanceTo(m.pos);
        const de = m.e.querySelector('.dist') || m.e.appendChild(el('div', 'dist'));
        de.textContent = Math.round(d) + 'm';
        m.e.style.display = '';
      } else m.e.style.display = behind ? 'none' : '';
      m.e.style.left = x.toFixed(1) + 'px'; m.e.style.top = y.toFixed(1) + 'px';
    }
    this.seen.clear();
    if (!this.nextSeen && this.nextText) { this.nextText = ''; this.nextEl.classList.add('hidden'); }
    this.nextSeen = false;
  }
}
