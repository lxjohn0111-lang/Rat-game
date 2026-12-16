// Full-screen moments: boss call cutscene, payday split, crew lineup dossier, workbench, wardrobe, takeover board,
// pause/settings, busted, ending.
import * as THREE from 'three';
import { CREW, CREW_ORDER, MILESTONES, TRUCKS, TRUCK_COLORS, UPGRADES, OUTFITS, DEBT_TOTAL } from '../game/data.js';
import { fmt, ABIL_ICON, ABIL_NAME, isTouch } from './hud.js';
import { CG } from '../sdk/crazy.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const LIC_TXT = { valid: 'VALID', expired: 'EXPIRED', none: 'NO LICENSE' };

export class Screens {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('scr');
    this.cur = null;
    this.fit();
    window.addEventListener('resize', () => this.fit());
    this.keyHandlers = [];
    window.addEventListener('keydown', (e) => {
      if (!this.cur) return;
      const h = this.cur.keys?.[e.code];
      if (h) { e.preventDefault(); h(); }
    });
  }
  get isOpen() { return !!this.cur; }
  // menus are laid out for at least 980x580 and scaled down as a whole on smaller screens
  fit() {
    const W = innerWidth, H = innerHeight, k = Math.min(1, W / 980, H / 580);
    const r = this.root.style;
    if (k < 1) { r.width = W / k + 'px'; r.height = H / k + 'px'; r.right = 'auto'; r.bottom = 'auto'; r.transform = `scale(${k})`; }
    else { r.width = r.height = r.right = r.bottom = r.transform = ''; }
    r.setProperty('--vw', (W / k) / 100 + 'px');
    r.setProperty('--vh', (H / k) / 100 + 'px');
    this.root.classList.toggle('short', H / k < 680);
  }
  open(html, cls = '', o = {}) {
    this.close(true);
    const g = this.game;
    const s = el('div', 'scr ' + (o.dim === false ? '' : 'dim ') + cls, html);
    this.root.appendChild(s);
    this.cur = { el: s, keys: {}, onClose: o.onClose };
    g.enterMenu(o.mode ?? 'menu');
    s.querySelectorAll('.btn, .close, .pol, .w, .colors i').forEach((b) => b.addEventListener('mouseenter', () => g.audio.ui('hover')));
    return s;
  }
  close(silent = false) {
    if (!this.cur) return;
    const c = this.cur;
    this.cur = null;
    c.el.remove();
    if (!silent) { this.game.exitMenu(); c.onClose && c.onClose(); }
  }
  btn(parent, sel, fn, sound = 'click') {
    const b = typeof sel === 'string' ? parent.querySelector(sel) : sel;
    if (!b) return;
    b.addEventListener('click', (e) => { e.stopPropagation(); if (b.classList.contains('dis')) { this.game.audio.ui('deny'); return; } this.game.audio.ui(sound); fn(e); });
  }
  portrait(look, kind = 'face') {
    const P = this.game.portraits;
    let u = P.get(look, kind);
    if (!u && this.game.assets.has('char', look)) { P.make(look); u = P.get(look, kind); }
    return u;
  }

  // ---------------- boss call cutscene ----------------
  async bossCall(job, ready) {
    const g = this.game;
    await g.ensureBoss();
    g.hud.endCall();
    const s = this.open(`<div class="cut"><div class="lb t"></div><div class="lb b"></div>
      <div class="sub"><div class="who">DON PUDDING</div><div class="txt"></div><div class="cont">${isTouch() ? 'Tap to skip' : '[Enter] / click to skip'}</div></div></div>`, '', { dim: false, mode: 'cutscene' });
    g.hud.setVisible(false);
    const cut = s.querySelector('.cut');
    requestAnimationFrame(() => cut.classList.add('on'));
    g.startCutscene();
    const txt = s.querySelector('.txt');
    const lines = job.quote.split(/(?<=[.!?])\s+(?=[A-Z"“])/).reduce((acc, x) => { if (acc.length && (acc[acc.length - 1] + ' ' + x).replace(/<[^>]+>/g, '').length < 95) acc[acc.length - 1] += ' ' + x; else acc.push(x); return acc; }, []);
    let skip = false;
    const adv = () => { skip = true; };
    s.addEventListener('click', adv);
    this.cur.keys = { Enter: adv, Space: adv, KeyE: adv, NumpadEnter: adv };
    g.audio.phone();
    await wait(700);
    for (const line of lines) {
      skip = false;
      const plain = line.replace(/<[^>]+>/g, '');
      g.bossRig.say(Math.min(4, plain.length * 0.045));
      g.audio.talk(0.75, Math.min(16, Math.ceil(plain.length / 6)), { vol: 0.13, gruff: 1 });
      // type out (keeping tags intact)
      for (let i = 1; i <= line.length && !skip; i++) {
        if (line[i - 1] === '<') { while (i < line.length && line[i - 1] !== '>') i++; }
        txt.innerHTML = line.slice(0, i);
        await wait(18);
      }
      txt.innerHTML = line;
      skip = false;
      const t0 = performance.now();
      while (!skip && performance.now() - t0 < 900 + plain.length * 32) await wait(30);
    }
    // job card
    const site = g.town.sites[job.siteId];
    const card = el('div', 'jobcard', `<h3>${job.type === 'deliver' ? '📦 DELIVERY' : job.type === 'takeover' ? '👑 THE TAKEOVER' : '🎯 THE JOB'}</h3>
      <div class="r"><span>Where</span><b>${site.name}</b></div>
      ${job.type === 'deliver' ? `<div class="r"><span>Cargo</span><b>${job.n} fragile crates</b></div><div class="r"><span>Pay</span><b>${fmt(job.pay)} / crate</b></div>`
        : `<div class="r"><span>Wants</span><b>${job.wantedText.replace(/<\/?b>/g, '')}</b></div><div class="r"><span>Expects</span><b>${fmt(job.target)}</b></div>`}
      <div class="r"><span>Boss cut</span><b>${g.store.s.isBoss || job.type === 'takeover' ? '0%' : '60%'}</b></div>
      ${job.event ? `<div class="ev"><b>${job.event.icon} ${job.event.title}</b>${job.event.desc}</div>` : ''}
      <div style="margin-top:14px;text-align:center"><span class="btn g go">LOADING…</span></div>`);
    cut.appendChild(card);
    s.querySelector('.cont').textContent = '';
    const go = card.querySelector('.go');
    go.classList.add('dis');
    await ready;
    go.classList.remove('dis');
    go.innerHTML = "LET'S ROLL! <span class='key m'>Enter</span>";
    await new Promise((res) => {
      const done = () => { res(); };
      this.btn(card, go, done, 'open');
      this.cur.keys = { Enter: done, NumpadEnter: done, Space: done };
    });
    s.removeEventListener('click', adv);
    cut.classList.remove('on');
    await wait(250);
    g.endCutscene();
    this.close();
    g.hud.setVisible(true);
  }

  // ---------------- payday ----------------
  async payday(r) {
    const g = this.game;
    const s = this.open(`<div class="panel pay"><div class="ptitle">PAYDAY!</div>${r.total >= r.target && !r.tutorial ? '<div class="stamp">TARGET MET</div>' : ''}
      <div><div class="lil" style="font-size:20px;margin-bottom:6px">${r.site}</div><div class="list"></div>
      <div class="tot"><span>TOTAL</span><span class="tv">$0</span></div></div>
      <div class="split"><div class="h">THE SPLIT</div>
        <div class="bar"><div class="boss">DON ${r.boss ? '60%' : '0%'}</div><div class="gang">GANG ${r.boss ? '40%' : '100%'}</div></div>
        <div class="nums"><span>To the Don (debt)<b class="bv">$0</b></span><span style="text-align:right">To the gang<b class="gv" style="color:#2a8a3a">$0</b></span></div>
        <div class="debtbig"><div class="t"><span>DEBT LEFT</span><span class="gold dl">${fmt(g.store.s.debt - r.before)}</span></div><div class="bar2"><em></em><i></i></div><div class="ms"></div></div>
        <div class="unl"></div>
      </div>
      <div class="btns"></div></div>`);
    const list = s.querySelector('.list');
    const rows = [...r.items.map((i) => ({ ...i, cls: '' })), ...r.bonuses.map((b) => ({ ...b, cls: 'bonus' })), ...r.broken.map((b) => ({ ...b, cls: 'broke', value: -b.value }))];
    if (!rows.length) rows.push({ name: 'Nothing... not even a sock.', value: 0, cls: 'broke' });
    const tv = s.querySelector('.tv');
    let run = 0, skip = false;
    s.addEventListener('click', () => { skip = true; });
    this.cur.keys = { Enter: () => { skip = true; } };
    for (let i = 0; i < rows.length; i++) {
      const x = rows[i];
      const row = el('div', 'it ' + x.cls, `<span>${x.name}${x.wanted ? '<span class="tagw">★ WANTED</span>' : ''}${x.cond != null && x.cond < 0.98 ? ` <span style="opacity:.6;font-size:12px">(${Math.round(x.cond * 100)}%)</span>` : ''}</span><span class="v">${x.value < 0 ? 'broken ' + fmt(-x.value) : (x.cls === 'bonus' ? '+' : '') + fmt(x.value)}</span>`);
      list.appendChild(row);
      requestAnimationFrame(() => row.classList.add('in'));
      list.scrollTop = list.scrollHeight;
      if (x.cls !== 'broke') run += x.value;
      tv.textContent = fmt(run);
      if (x.value > 0) g.audio.coin(i);
      if (!skip) await wait(Math.max(70, 260 - i * 12));
    }
    tv.textContent = fmt(r.total);
    g.audio.cash();
    await wait(skip ? 50 : 350);
    // split
    const bossEl = s.querySelector('.split .boss'), gangEl = s.querySelector('.split .gang');
    bossEl.style.flex = r.boss ? 60 : 0.001; gangEl.style.flex = r.boss ? 40 : 100;
    const bv = s.querySelector('.bv'), gv = s.querySelector('.gv');
    const t0 = performance.now();
    await new Promise((res) => {
      const f = () => { const k = Math.min(1, (performance.now() - t0) / 900); bv.textContent = fmt(r.boss * k); gv.textContent = fmt(r.gang * k); if (k < 1) requestAnimationFrame(f); else res(); };
      f();
    });
    // debt bar
    const D = g.store.s.debt;
    const em = s.querySelector('.bar2 em'), bi = s.querySelector('.bar2 i'), dl = s.querySelector('.dl');
    bi.style.width = (r.before / D) * 100 + '%'; em.style.width = (r.before / D) * 100 + '%';
    await wait(60);
    em.style.width = (r.after / D) * 100 + '%';
    setTimeout(() => { bi.style.width = (r.after / D) * 100 + '%'; }, 500);
    const t1 = performance.now();
    await new Promise((res) => {
      const f = () => { const k = Math.min(1, (performance.now() - t1) / 1500); dl.textContent = fmt(D - (r.before + (r.after - r.before) * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(f); else res(); };
      f();
    });
    const nm = g.store.nextMilestone();
    s.querySelector('.ms').innerHTML = r.isBoss ? 'You are the boss now. 100% of every haul is yours!' : nm ? `Next unlock: <b>${nm.title}</b> — ${fmt(Math.max(0, nm.at - r.after))} to go` : '<b>THE TAKEOVER</b> is ready on the debt board!';
    if (r.stamp) g.hud.toast('🪪 Everyone on the crew now has a VALID driver\'s license!', 'gold', 5);
    // milestones
    const unl = s.querySelector('.unl');
    for (const m of r.reached) {
      await wait(400);
      unl.appendChild(el('div', 'unlock', `<div class="k">UNLOCKED!</div><div class="n">${m.title}</div><div class="d">${m.desc}</div>`));
      g.audio.fanfare();
      g.render.doFlash?.(0xffd35f, 0.25);
    }
    // buttons
    const btns = s.querySelector('.btns');
    btns.innerHTML = `<span class="btn g ok">COLLECT <span class="key m">Enter</span></span>`;
    const canAd = CG.ready && r.gang > 0 && !r.tutorial;
    if (canAd) btns.insertAdjacentHTML('afterbegin', `<span class="btn y dbl"><span class="ad">📺</span> DOUBLE GANG CUT (+${fmt(r.gang)})</span>`);
    await new Promise((res) => {
      this.btn(btns, '.ok', res, 'buy');
      this.cur.keys = { Enter: res, NumpadEnter: res };
      if (canAd) this.btn(btns, '.dbl', async () => {
        const b = btns.querySelector('.dbl');
        b.classList.add('dis');
        const ok = await g.rewardedAd();
        if (ok) { g.store.s.cash += r.gang; g.save(); g.audio.cash(); gv.textContent = fmt(r.gang * 2); b.textContent = 'DOUBLED! 🎉'; }
        else { b.textContent = 'Ad not available right now'; }
      });
    });
    this.close();
  }

  // ---------------- crew lineup (draft / recruit / bail) ----------------
  lineup() {
    const g = this.game, st = g.store.s;
    let team = [...st.team].filter((id) => !st.jailed[id]);
    let sel = g.crew.current?.id ?? team[0] ?? 'gus';
    const s = this.open(`<div class="panel board"><div class="ptitle">THE LINEUP</div><span class="close">✕</span>
      <div class="pols"></div><div class="dos"></div><div class="mug"></div>
      <div class="teamstrip"></div><div class="acts"><span class="btn p cancel">CANCEL</span><span class="btn g accept">ACCEPT</span></div></div>`);
    const pols = s.querySelector('.pols'), dos = s.querySelector('.dos'), mug = s.querySelector('.mug'), teamEl = s.querySelector('.teamstrip');
    const status = (id) => st.jailed[id] ? 'jail' : st.owned.includes(id) ? (team.includes(id) ? 'team' : 'owned') : st.recruitable.includes(id) ? 'hire' : 'lock';
    const render = () => {
      pols.innerHTML = '';
      for (const id of CREW_ORDER) {
        const d = CREW[id], stt = status(id);
        const p = el('div', 'pol' + (id === sel ? ' sel' : '') + (stt === 'lock' ? ' locked' : ''), `<div class="pin"></div><div class="ph"></div><div class="nm">${stt === 'lock' ? '???' : d.name}</div>${{ team: '<span class="tag2 team">TEAM</span>', jail: '<span class="tag2 jail">JAIL</span>', hire: `<span class="tag2">${fmt(d.cost)}</span>`, lock: '<span class="tag2 lock">LOCKED</span>', owned: '' }[stt]}`);
        const u = this.portrait(g.store.outfitLook(id));
        if (u) p.querySelector('.ph').style.backgroundImage = `url(${u})`;
        else if (stt !== 'lock') g.assets.char(g.store.outfitLook(id)).then(() => { if (this.cur?.el === s) render(); });
        p.addEventListener('click', () => { sel = id; g.audio.ui('click'); render(); });
        pols.appendChild(p);
      }
      const d = CREW[sel], stt = status(sel), look = g.store.outfitLook(sel);
      const lic = g.store.license(sel);
      const ms = MILESTONES.find((m) => m.unlock.recruit === sel);
      let act = '';
      if (stt === 'team') act = `<span class="btn s p tog">REMOVE FROM TEAM</span>`;
      else if (stt === 'owned') act = `<span class="btn s g tog ${team.length >= 4 ? 'dis' : ''}">ADD TO TEAM</span>`;
      else if (stt === 'hire') act = `<span class="btn s y hire ${st.cash < d.cost ? 'dis' : ''}">RECRUIT ${fmt(d.cost)}</span>`;
      else if (stt === 'jail') act = `<span class="btn s y bail ${st.cash < st.jailed[sel] ? 'dis' : ''}">BAIL ${fmt(st.jailed[sel])}</span>${CG.ready ? '<span class="btn s o bailad">📺 FREE BAIL</span>' : ''}`;
      const locked = stt === 'lock';
      dos.innerHTML = `<div><div class="name">${locked ? '???' : d.name}</div><span class="role">${d.role}</span></div>
        <div class="bio">${locked ? `Unlocks at the <b>${ms?.title ?? '???'}</b> milestone (${fmt(ms?.at ?? 0)} debt paid).` : d.bio}</div>
        <div class="stat"><span>SIZE</span><div class="sizes">${[1, 2, 3, 4].map((k) => `<i class="${k === d.size ? 'on' : ''}" style="height:${16 + k * 7}px"></i>`).join('')}</div></div>
        <div class="stat"><span>SPEED</span><div class="sbar"><i style="width:${Math.round((d.speed / 1.3) * 100)}%"></i></div></div>
        <div class="stat"><span>CARRY</span><div class="sbar"><i style="width:${d.strength}%"></i></div></div>
        <div class="ab"><span class="i">${ABIL_ICON[d.ability]}</span><div><b>${ABIL_NAME[d.ability]} <span class="key m">Q</span></b><span>${d.abilityDesc.replace(/^[A-Z ]+: /, '')}</span></div></div>
        <div class="lic"><div class="ph2"></div><div><div class="t">DRIVER'S LICENSE</div><div class="s ${lic}">${LIC_TXT[lic]}</div><div style="font-size:11px;font-weight:600;opacity:.75">${lic === 'valid' ? 'Drives straight. Mostly.' : 'Steering gets... wobbly. Steal the DMV stamp!'}</div></div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:auto">${act}</div>`;
      const fu = this.portrait(look);
      if (fu) dos.querySelector('.ph2').style.backgroundImage = `url(${fu})`;
      const bu = locked ? null : this.portrait(look, 'body');
      mug.innerHTML = `${[1.6, 1.4, 1.2, 1.0, 0.8].map((h, i) => `<span class="hl" style="top:${8 + i * 17}%">${h.toFixed(1)}m</span>`).join('')}<div class="img" style="${bu ? `background-image:url(${bu})` : ''}${locked ? ';filter:brightness(0)' : ''}"></div><div class="plate">${locked ? '???' : d.name.toUpperCase()}<br><span style="font-size:11px">MILLBROOK PD · ${String(CREW_ORDER.indexOf(sel) + 1).padStart(3, '0')}-${d.role.slice(0, 3)}</span></div>`;
      teamEl.innerHTML = 'TEAM ' + [0, 1, 2, 3].map((i) => { const id = team[i]; const u = id && this.portrait(g.store.outfitLook(id)); return `<i class="${id ? '' : 'e'}" style="${u ? `background-image:url(${u})` : ''}"></i>`; }).join('') + ` <span style="font-size:12px;opacity:.7;margin-left:6px">${team.length}/4</span>`;
      this.btn(dos, '.tog', () => { if (team.includes(sel)) { if (team.length > 1) team = team.filter((x) => x !== sel); else g.hud.toast('You need at least one crook!', 'warn'); } else if (team.length < 4) team.push(sel); render(); });
      this.btn(dos, '.hire', () => { st.cash -= d.cost; st.owned.push(sel); if (team.length < 4) team.push(sel); g.audio.fanfare(); g.hud.toast(`${d.name} joined the crew!`, 'good'); g.save(); render(); }, 'buy');
      this.btn(dos, '.bail', () => { st.cash -= st.jailed[sel]; delete st.jailed[sel]; if (team.length < 4) team.push(sel); g.hud.toast(`${d.name} is out of jail!`, 'good'); g.save(); render(); }, 'buy');
      this.btn(dos, '.bailad', async () => { const ok = await g.rewardedAd(); if (ok) { delete st.jailed[sel]; if (team.length < 4) team.push(sel); g.hud.toast(`${d.name} is out of jail!`, 'good'); g.save(); render(); } else g.hud.toast('Ad not available right now. Try cash bail.', 'info'); });
    };
    render();
    const apply = () => {
      const changed = team.join() !== st.team.filter((id) => !st.jailed[id]).join();
      st.team = team;
      g.save();
      this.close();
      if (changed) g.respawnTeam();
    };
    this.btn(s, '.accept', apply, 'open');
    this.btn(s, '.cancel', () => this.close());
    this.btn(s, '.close', () => this.close());
    this.cur.keys = { Enter: apply };
  }

  // ---------------- workbench (trucks, paint, upgrades) ----------------
  bench(tab = 'trucks') {
    const g = this.game, st = g.store.s;
    const s = this.open(`<div class="panel shop"><div class="ptitle">THE WORKBENCH</div><span class="close">✕</span>
      <div class="tabs"><span class="btn t1" data-t="trucks">🚚 TRUCKS</span><span class="btn t2" data-t="paint">🎨 PAINT</span><span class="btn t3" data-t="upgrades">🔧 UPGRADES</span><span style="margin-left:auto" class="lil cashl"></span></div>
      <div class="grid"></div></div>`);
    const grid = s.querySelector('.grid');
    const render = () => {
      s.querySelectorAll('.tabs .btn').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
      s.querySelector('.cashl').innerHTML = `<span style="font-size:26px;color:#2a8a3a">${fmt(st.cash)}</span>`;
      grid.innerHTML = '';
      if (tab === 'trucks') {
        TRUCKS.forEach((t, i) => {
          const owned = st.trucksOwned.includes(i), unlocked = i === 0 || (st.truckUnlock ?? []).includes(i) || owned;
          if (t.gold && !owned) return;
          const c = el('div', 'card' + (st.truckLevel === i ? ' cur' : ''), `${owned ? '<span class="own">OWNED</span>' : ''}<h4>${t.name}</h4><p>Bed ${t.bedL.toFixed(1)} × ${t.bedW.toFixed(1)}m · Power ${Math.round(t.power * 100)}%</p>
            <div class="pips">${[0, 1, 2].map((k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
            ${st.truckLevel === i ? '<span class="btn s dis">DRIVING IT</span>' : owned ? '<span class="btn s g use">USE</span>' : unlocked ? `<span class="btn s y buy ${st.cash < t.cost ? 'dis' : ''}">BUY ${fmt(t.cost)}</span>` : `<span class="btn s dis">🔒 ${MILESTONES.find((m) => m.unlock.truck === i)?.title ?? ''}</span>`}`);
          this.btn(c, '.use', () => { st.truckLevel = i; g.rebuildTruck(); g.save(); render(); });
          this.btn(c, '.buy', () => { st.cash -= t.cost; st.trucksOwned.push(i); st.truckLevel = i; g.rebuildTruck(); g.audio.fanfare(); g.save(); render(); }, 'buy');
          grid.appendChild(c);
        });
      } else if (tab === 'paint') {
        const c = el('div', 'card', `<h4>Paint Job</h4><p>$300 per fresh coat. Cops hate this one trick.</p><div class="colors">${TRUCK_COLORS.map((col) => `<i data-c="${col}" class="${col === st.truckColor ? 'on' : ''}" style="background:${hex(col)}"></i>`).join('')}</div>`);
        c.querySelectorAll('.colors i').forEach((ci) => ci.addEventListener('click', () => {
          const col = +ci.dataset.c; if (col === st.truckColor) return;
          if (st.cash < 300) { g.audio.ui('deny'); g.hud.toast('Not enough cash!', 'warn'); return; }
          st.cash -= 300; st.truckColor = col; g.rebuildTruck(); g.audio.ui('buy'); g.save(); render();
        }));
        grid.appendChild(c);
      } else {
        for (const k of Object.keys(UPGRADES)) {
          const u = UPGRADES[k], lvl = st.upgrades[k] ?? 0, max = u.costs.length, cost = u.costs[lvl];
          const c = el('div', 'card', `<h4>${u.name}</h4><p>${u.desc}</p><div class="pips">${u.costs.map((_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>
            ${lvl >= max ? '<span class="btn s dis">MAXED</span>' : `<span class="btn s y buy ${st.cash < cost ? 'dis' : ''}">UPGRADE ${fmt(cost)}</span>`}`);
          this.btn(c, '.buy', () => { st.cash -= cost; st.upgrades[k] = lvl + 1; if (k === 'horn') g.audio.horn(true); g.save(); render(); }, 'buy');
          grid.appendChild(c);
        }
      }
    };
    s.querySelectorAll('.tabs .btn').forEach((b) => this.btn(s, b, () => { tab = b.dataset.t; render(); }));
    this.btn(s, '.close', () => this.close());
    render();
  }

  // ---------------- wardrobe ----------------
  wardrobe() {
    const g = this.game, st = g.store.s;
    let who = g.crew.current?.id ?? st.owned[0];
    const s = this.open(`<div class="panel shop"><div class="ptitle">'80s WARDROBE</div><span class="close">✕</span>
      <div class="whos"></div><div class="grid"></div></div>`);
    const whoEl = s.querySelector('.whos'), grid = s.querySelector('.grid');
    const render = () => {
      whoEl.innerHTML = '';
      for (const id of st.owned) {
        const w = el('div', 'w' + (id === who ? ' on' : ''));
        const u = this.portrait(g.store.outfitLook(id));
        if (u) w.style.backgroundImage = `url(${u})`;
        w.title = CREW[id].name;
        w.addEventListener('click', () => { who = id; g.audio.ui('click'); render(); });
        whoEl.appendChild(w);
      }
      whoEl.insertAdjacentHTML('beforeend', `<span class="lil" style="align-self:center;font-size:28px;margin-left:10px">${CREW[who].name}</span><span style="margin-left:auto;align-self:center" class="lil"><span style="font-size:26px;color:#2a8a3a">${fmt(st.cash)}</span></span>`);
      grid.innerHTML = '';
      OUTFITS.forEach((o, i) => {
        const owned = st.outfitsOwned.includes(i), on = (st.outfits[who] ?? 0) === i;
        const sw = o.top ? `<i style="background:${hex(o.hat)}" class="b"></i><i style="background:${hex(o.top)}"></i><i style="background:${hex(o.bottom)}"></i>` : '<i style="background:#c8b89a"></i><i style="background:#8a6a4a"></i><i class="b" style="background:#5a4a3a"></i>';
        const c = el('div', 'card' + (on ? ' cur' : ''), `${owned && i ? '<span class="own">OWNED</span>' : ''}<h4>${o.name}</h4><div class="sw" style="background:${o.top ? `linear-gradient(135deg, ${hex(o.top)}33, ${hex(o.bottom)}33)` : '#efe6cf'}">${sw}</div>
          ${on ? '<span class="btn s dis">WEARING</span>' : owned ? '<span class="btn s g use">WEAR</span>' : `<span class="btn s y buy ${st.cash < o.cost ? 'dis' : ''}">BUY ${fmt(o.cost)}</span>`}<p>${owned ? 'Unlocked for the whole crew.' : 'Unlocks for the whole crew.'}</p>`);
        const wear = async () => {
          st.outfits[who] = i; g.save(); render();
          await g.changeOutfit(who);
          if (this.cur?.el === s) render();
        };
        this.btn(c, '.use', wear);
        this.btn(c, '.buy', () => { st.cash -= o.cost; st.outfitsOwned.push(i); g.audio.fanfare(); wear(); }, 'buy');
        grid.appendChild(c);
      });
    };
    this.btn(s, '.close', () => this.close());
    render();
  }

  // ---------------- takeover / debt board ----------------
  debt() {
    const g = this.game, st = g.store.s;
    const s = this.open(`<div class="panel poster"><div class="ptitle">THE TAKEOVER</div><span class="close">✕</span>
      <div class="art"><div class="t">THE GOLDEN THRONE</div></div>
      <div style="display:flex;flex-direction:column;gap:12px"><h2>Debt to Don Pudding</h2>
        <div class="debt" style="width:100%"><div class="lbl" style="font-size:18px"><span>PAID ${fmt(st.debtPaid)}</span><span class="gold">${fmt(st.debt - st.debtPaid)} LEFT</span></div><div class="bar" style="height:22px"><i style="width:${(st.debtPaid / st.debt) * 100}%"></i></div></div>
        <div class="ms"></div>
        <div class="pays" style="display:flex;gap:8px;flex-wrap:wrap"></div>
        <div class="tk"></div>
      </div></div>`);
    const art = s.querySelector('.art');
    const tu = g.portraits.prop?.('bigchair');
    if (tu) art.style.backgroundImage = `radial-gradient(circle at 50% 60%, #ffcf3a44, transparent 60%), url(${tu})`;
    const render = () => {
      const ms = s.querySelector('.ms');
      ms.innerHTML = MILESTONES.map((m, i) => `<div class="${i < st.milestones ? 'done' : i === st.milestones ? 'next' : ''}"><span>${i < st.milestones ? '✅' : i === st.milestones ? '➡️' : '🔒'} ${m.title}</span><b>${fmt(m.at)}</b></div>`).join('');
      const pays = s.querySelector('.pays');
      const left = st.debt - st.debtPaid;
      pays.innerHTML = st.isBoss ? '' : [1000, 10000, 50000].filter((v) => v < left).map((v) => `<span class="btn s y" data-v="${v}">PAY ${fmt(v)}</span>`).join('') + `<span class="btn s o" data-v="all">PAY ALL I CAN</span>`;
      pays.querySelectorAll('.btn').forEach((b) => {
        const v = b.dataset.v === 'all' ? Math.min(st.cash, left) : +b.dataset.v;
        if (st.cash < v || v <= 0) b.classList.add('dis');
        this.btn(pays, b, () => {
          st.cash -= v;
          const reached = g.store.payDebt(v);
          for (const m of reached) { g.hud.big('UNLOCKED!', m.title); g.audio.fanfare(); CG.happytime(); }
          CG.completion(g.store.completion());
          g.save();
          this.close(); this.debt();
        }, 'buy');
      });
      const tk = s.querySelector('.tk');
      if (st.isBoss) tk.innerHTML = '<div class="lil" style="font-size:24px;color:#ffcf3a">👑 You ARE the Don now.</div>';
      else if (st.takeover) { tk.innerHTML = '<span class="btn y go" style="font-size:26px">👑 START THE TAKEOVER</span>'; this.btn(tk, '.go', () => { this.close(); g.jobs.startTakeover(); }, 'open'); }
      else tk.innerHTML = `<div style="font-weight:600;opacity:.85;font-size:14px">Pay off the full <b>${fmt(DEBT_TOTAL)}</b> and the Don's mansion on the hill is yours to rob. His <b style="color:#ffcf3a">Golden Throne</b> makes YOU the boss of Millbrook.</div>`;
    };
    render();
    this.btn(s, '.close', () => this.close());
  }

  // ---------------- pause / settings ----------------
  pause() {
    const g = this.game, st = g.store.s, set = st.settings;
    const s = this.open(`<div class="panel pause"><div class="ptitle">PAUSED</div>
      <div class="row"><span>${isTouch() ? 'Look' : 'Mouse'} sensitivity</span><input type="range" min="0.2" max="2.5" step="0.05" data-k="sens"><span class="v"></span></div>
      <div class="row"><span>Sound volume</span><input type="range" min="0" max="1" step="0.05" data-k="vol"><span class="v"></span></div>
      <div class="row"><span>Music volume</span><input type="range" min="0" max="1" step="0.05" data-k="music"><span class="v"></span></div>
      <div class="row"><span>Field of view</span><input type="range" min="60" max="95" step="1" data-k="fov"><span class="v"></span></div>
      <div class="row"><span>Graphics</span><div class="seg2 q">${['auto', 'high', 'medium', 'low'].map((q) => `<span class="btn ${set.quality === q ? 'on' : ''}" data-q="${q}">${q.toUpperCase()}</span>`).join('')}</div><span></span></div>
      <div class="row${isTouch() ? ' hide' : ''}"><span>Invert mouse Y</span><div class="seg2 inv"><span class="btn ${set.invert ? 'on' : ''}" data-i="1">ON</span><span class="btn ${set.invert ? '' : 'on'}" data-i="0">OFF</span></div><span></span></div>
      ${isTouch() ? `<div class="ctrls">
        <span class="key m">STICK</span><span>Move (push all the way to run)</span><span class="key m">DRAG</span><span>Look (right side)</span>
        <span class="key m">GRAB</span><span>Grab / drop / punch</span><span class="key m">THROW</span><span>Throw what you hold</span>
        <span class="key m">USE</span><span>Doors, truck, phone (hold to pick)</span><span class="key m">SKILL</span><span>Crew ability</span>
        <span class="key m">FACE</span><span>Tap a crew face to switch</span><span class="key m">YOU</span><span>Tap your face: follow / wait</span>
      </div>` : `      <div class="ctrls">
        <span class="key">WASD</span><span>Move</span><span class="key">Shift</span><span>Sprint</span>
        <span class="key">Space</span><span>Jump</span><span class="key">C</span><span>Crouch (sneak)</span>
        <span class="key m">LMB</span><span>Grab / drop / punch</span><span class="key m">RMB</span><span>Throw</span>
        <span class="key">E</span><span>Interact / hold to pick</span><span class="key">R</span><span>Rotate held item</span>
        <span class="key">Q</span><span>Crew ability</span><span class="key">TAB</span><span>Switch crew</span>
        <span class="key">F</span><span>Crew follow / wait</span><span class="key">V</span><span>Camera view</span>
        <span class="key m">Wheel</span><span>Hold distance</span><span class="key">H</span><span>Horn (truck)</span>
      </div>`}
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><span class="btn s p reset">RESET SAVE</span><span class="btn g res">RESUME</span></div></div>`);
    s.querySelectorAll('input[type=range]').forEach((r) => {
      const k = r.dataset.k, v = r.parentElement.querySelector('.v');
      r.value = set[k];
      const show = () => { v.textContent = k === 'fov' ? Math.round(set[k]) : k === 'sens' ? (+set[k]).toFixed(2) : Math.round(set[k] * 100) + '%'; };
      show();
      r.addEventListener('input', () => { set[k] = +r.value; show(); g.applySettings(); });
    });
    s.querySelectorAll('.q .btn').forEach((b) => this.btn(s, b, () => { set.quality = b.dataset.q; s.querySelectorAll('.q .btn').forEach((x) => x.classList.toggle('on', x === b)); g.applySettings(true); }));
    s.querySelectorAll('.inv .btn').forEach((b) => this.btn(s, b, () => { set.invert = b.dataset.i === '1'; s.querySelectorAll('.inv .btn').forEach((x) => x.classList.toggle('on', x === b)); g.applySettings(); }));
    let armed = false;
    this.btn(s, '.reset', (e) => {
      const b = s.querySelector('.reset');
      if (!armed) { armed = true; b.textContent = 'CLICK AGAIN TO WIPE'; return; }
      g.store.reset(); location.reload();
    });
    const res = () => { g.save(); this.close(); };
    this.btn(s, '.res', res, 'open');
    this.cur.keys = { Enter: res, KeyP: res };
  }

  // ---------------- busted ----------------
  async busted(info) {
    const g = this.game;
    const s = this.open(`<div class="bust"><h1>BUSTED!</h1><p>The whole crew got hauled off to Millbrook Jail.</p>
      <p>Don Pudding bailed out <b style="color:#ffd23f">${info.freed}</b>... and added <b style="color:#ff6a6a">${fmt(info.fee)}</b> to your debt.</p>
      <p style="opacity:.8">Bail the others out at the Lineup board.</p><br><span class="btn y ok">BACK TO THE HIDEOUT</span></div>`);
    g.audio.sad();
    await new Promise((res) => { this.btn(s, '.ok', res); this.cur.keys = { Enter: res }; });
    this.close();
  }

  // ---------------- ending ----------------
  async ending() {
    const g = this.game, st = g.store.s;
    const s = this.open(`<div class="bust ending"><h1>👑 YOU'RE THE DON NOW!</h1>
      <p>The Golden Throne is yours. Don Pudding now works for YOU (he makes great coffee).</p>
      <p>Nights: <b>${st.day}</b> · Stolen: <b>${fmt(st.totalStolen)}</b> · Items: <b>${st.itemsStolen}</b> · Busted: <b>${st.timesBusted}×</b></p>
      <p style="color:#ffd23f">Unlocked: THE GOLDEN HAULER truck · 100% of every haul is yours from now on.</p><br><span class="btn y ok">KEEP STEALING</span></div>`);
    g.audio.fanfare();
    for (let i = 0; i < 90; i++) {
      const c = el('i', 'conf');
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = ['#ffd23f', '#ff4f8b', '#3fc45a', '#48b6ff', '#fff'][i % 5];
      c.style.animationDuration = 2.5 + Math.random() * 3 + 's';
      c.style.animationDelay = Math.random() * 2 + 's';
      s.appendChild(c);
    }
    await new Promise((res) => { this.btn(s, '.ok', res, 'open'); this.cur.keys = { Enter: res }; });
    this.close();
  }
}
