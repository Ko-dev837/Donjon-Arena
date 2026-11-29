window.G = window.G || {};
/* =====================================================================
   js/sys/bonus-portals.js — portails bonus DANS les donjons
   Quand une salle est nettoyée, un second portail peut s'ouvrir à côté de la porte du nord.
   On choisit : y entrer (marcher dedans) ou l'ignorer et prendre la porte normale.
     💰 Salle au trésor      → une salle de coffres riches est insérée avant la suite
     ⚔️ Défi d'élite          → une salle d'élites plus dure, avec un coffre de récompense
     💚 Source de vie         → soin complet + mana + bénédiction (+10 % de dégâts, 3 min), sur place
     🌀 Raccourci vers le boss → saute les salles restantes jusqu'au boss (moins de butin, plus vite)
   Au plus 2 portails bonus par donjon ; jamais en épreuve de promotion ni en coop en ligne.
   ===================================================================== */
(() => {
  'use strict';
  const G = window.G;
  const TYPES = {
    tresor: { name: 'Salle au trésor', icon: '💰', color: 0xffd040, css: '#ffd040', w: 34, desc: 'Des coffres riches vous attendent derrière.' },
    elite: { name: 'Défi d\'élite', icon: '⚔️', color: 0xff4a4a, css: '#ff6a6a', w: 30, desc: 'Des élites plus coriaces… et un coffre de récompense.' },
    source: { name: 'Source de vie', icon: '💚', color: 0x5aff9a, css: '#7affb0', w: 20, desc: 'Soin complet, mana et une bénédiction de dégâts.' },
    raccourci: { name: 'Raccourci vers le boss', icon: '🌀', color: 0xb06aff, css: '#c08aff', w: 16, desc: 'Saute directement à la salle du boss.' },
  };
  const MAX_PER_RUN = 2, CHANCE = 0.32, RADIUS = 1.35;
  const S = { runId: null, count: 0, cur: null, nearT: 0 };
  const rnd = () => ((G.rng && G.rng.float) ? G.rng.float() : Math.random());
  const clone = (o) => JSON.parse(JSON.stringify(o || {}));
  const U = () => G.UI || {};
  const banner = (h, d) => { try { U().banner && U().banner(h, d); } catch (e) { /* ignore */ } };

  function eligible(run, index) {
    if (!run || run.finished || run.ended) return false;
    try { if (G.game && G.game.net && G.game.net.role) return false; } catch (e) { /* ignore */ }
    const d = run.dungeon || {}, pt = run.portal || {};
    if (d.type === 'epreuve' || pt.type === 'epreuve' || d.trial) return false;
    if (run.nextBranch) return false;
    const rooms = run.rooms || [], rd = run.roomData || {};
    if (index == null || index >= rooms.length - 1) return false;
    if (rd.boss || rd.type === 'boss' || rd.type === 'miniboss' || rd.bonusPortal) return false;
    const nxt = rooms[index + 1] || {};
    if (nxt.type === 'boss') return false;
    return true;
  }
  function pickType(run, index) {
    const rooms = run.rooms || [];
    const bossAt = rooms.findIndex((r, i) => i > index && r && r.type === 'boss');
    const list = Object.keys(TYPES).filter((k) => k !== 'raccourci' || (bossAt > index + 2));
    const tot = list.reduce((s, k) => s + TYPES[k].w, 0); let x = rnd() * tot;
    for (const k of list) { x -= TYPES[k].w; if (x <= 0) return k; }
    return list[0];
  }
  function freeSpot(run) {
    const obs = run.obstacles || [];
    const cands = [[-7, -6], [7, -6], [-8.5, -1.5], [8.5, -1.5], [-6, 3], [6, 3]];
    const p = run.player && run.player.pos;
    const ok = (x, z) => !obs.some((o) => o && Math.abs(o.x - x) < (o.hw || o.r || 0.6) + 1.6 && Math.abs(o.z - z) < (o.hd || o.r || 0.6) + 1.6) && (!p || Math.hypot(p.x - x, p.z - z) > 2.2);
    const free = cands.filter(([x, z]) => ok(x, z));
    return (free.length ? free : cands)[Math.floor(rnd() * (free.length ? free.length : cands.length))];
  }
  function sceneOf(run) { return (run.room && run.room.group && run.room.group.parent) || (G.core && G.core.scene) || null; }

  function open(run, index, forced) {
    const type = forced && TYPES[forced] ? forced : pickType(run, index), T = TYPES[type];
    const [x, z] = freeSpot(run);
    let mesh = null;
    try {
      mesh = G.VFX && G.VFX.portal ? G.VFX.portal({ x, y: 0, z }, T.color, 0.62) : null;
      const sc = sceneOf(run); if (mesh && sc) sc.add(mesh);
    } catch (e) { mesh = null; }
    S.cur = { type, x, z, mesh, index, runId: run.id, used: false };
    S.count++; S.nearT = 0;
    banner(T.icon + ' <b style="color:' + T.css + '">Un portail bonus s\'est ouvert : ' + T.name + '</b><br><small>' + T.desc + ' Marchez dedans… ou prenez la porte du nord.</small>', 3);
    try { G.sfx && G.sfx.play && G.sfx.play('portal'); } catch (e) { /* ignore */ }
  }
  function close(burst) {
    const c = S.cur; S.cur = null;
    if (!c || !c.mesh) return;
    try { if (burst && c.mesh.userData && c.mesh.userData.burst) c.mesh.userData.burst(); } catch (e) { /* ignore */ }
    const m = c.mesh;
    setTimeout(() => { try { if (m.parent) m.parent.remove(m); } catch (e) { /* ignore */ } }, burst ? 350 : 0);
  }

  // ----- salles insérées -----
  function treasureRoom(run) {
    const base = clone(run.roomData);
    return Object.assign(base, { type: 'treasure', waves: [], chest: false, boss: null, miniboss: false, bonusPortal: true,
      data: { chests: 3, mimicChance: 0.04, rich: true, seed: Math.floor(rnd() * 1e9) }, name: 'Salle au trésor', icon: '💰' });
  }
  function eliteRoom(run) {
    const base = clone(run.roomData);
    let waves = clone(base.waves || []);
    if (!waves.length) { const any = (run.rooms || []).find((r) => r && r.waves && r.waves.length); waves = clone(any ? any.waves : []); }
    if (waves.length === 1) waves.push(clone(waves[0]));
    waves = waves.slice(0, 2).map((w) => (w || []).map((g, i) => Object.assign({}, g, { count: Math.max(1, (g.count || 1) + (i === 0 ? 0 : 1)), elite: i === 0 ? true : !!g.elite })));
    return Object.assign(base, { type: 'elite', waves, chest: true, boss: null, miniboss: false, bonusPortal: true,
      data: Object.assign({}, base.data || {}, { traps: [], cache: { seed: Math.floor(rnd() * 1e9), rich: true } }), name: 'Défi d\'élite', icon: '⚔️' });
  }
  function goThrough(run) {
    // entrer : on place le héros dans l'encadrement de la porte du nord → la transition normale du jeu prend le relais
    const p = run.player; if (!p) return;
    const dob = run.room && run.room.door && run.room.door.obstacle;
    p.pos.x = dob ? dob.x : 0; p.pos.z = -14.8;   // HALF = 14 dans game.js
  }
  function enter(run) {
    const c = S.cur; if (!c || c.used) return;
    c.used = true;
    const T = TYPES[c.type];
    if (c.type === 'source') {
      try {
        const api = G.SkillAPI, pl = api && api.player && api.player();
        if (pl) { api.heal(pl.pvMax); if (pl.manaMax && api.restoreMana) api.restoreMana(pl.manaMax); api.text && api.text(pl.pos, 'SOURCE DE VIE', T.css, 1.2); api.vfx && api.vfx('levelUpBurst', pl.pos, { color: T.color }); }
        if (G.Procgen && G.Procgen.addBuff) G.Procgen.addBuff({ id: 'source_vie', name: 'Source de vie', icon: '💚', duration: 180, fx: { dmgDealt: 1.1 } });
      } catch (e) { /* ignore */ }
      banner('💚 <b>Source de vie</b><br><small>PV et mana restaurés · +10 % de dégâts pendant 3 min</small>', 2.2);
      close(true);
      return;
    }
    if (c.type === 'tresor') run.nextBranch = [treasureRoom(run)];
    else if (c.type === 'elite') run.nextBranch = [eliteRoom(run)];
    else if (c.type === 'raccourci') {
      const rooms = run.rooms || [], i = run.roomIndex;
      const boss = rooms.slice(i + 1).filter((r) => r && r.type === 'boss');
      if (boss.length) run.nextBranch = { rooms: boss, replace: true };
    }
    banner(T.icon + ' <b style="color:' + T.css + '">' + T.name + '</b>', 1.4);
    close(true);
    goThrough(run);
  }

  function onRoomCleared(p) {
    const run = (p && p.run) || (G.game && G.game.run); if (!run) return;
    if (S.runId !== run.id) { S.runId = run.id; S.count = 0; S.cur = null; }
    if (S.count >= MAX_PER_RUN || S.cur) return;
    if (!eligible(run, p && p.index != null ? p.index : run.roomIndex)) return;
    if (rnd() > CHANCE) return;
    setTimeout(() => { const r = G.game && G.game.run; if (r === run && r.roomState === 'cleared' && !S.cur) open(r, r.roomIndex); }, 900);
  }
  function onTick(p) {
    const c = S.cur; if (!c) return;
    const run = (p && p.run) || (G.game && G.game.run);
    if (!run || run.id !== c.runId || run.roomIndex !== c.index || run.transition) { close(false); return; }
    const pl = run.player; if (!pl || pl.dead) return;
    const d = Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z);
    if (d < RADIUS) { enter(run); return; }
    S.nearT -= (p && p.dt) || 0.016;
    if (d < 6 && S.nearT <= 0) { S.nearT = 2.6; try { G.SkillAPI && G.SkillAPI.text && G.SkillAPI.text({ x: c.x, y: 2.2, z: c.z }, TYPES[c.type].icon + ' ' + TYPES[c.type].name, TYPES[c.type].css, 1.2); } catch (e) { /* ignore */ } }
  }
  function boot() {
    if (!G.bus || !G.bus.on) return;
    G.bus.on('roomCleared', onRoomCleared);
    G.bus.on('tick', onTick);
    G.bus.on('roomStart', () => close(false));
    G.bus.on('runEnd', () => { close(false); S.runId = null; });
  }
  G.BonusPortals = { TYPES, state: S, open: (t) => { const r = G.game && G.game.run; if (!r) return false; close(false); open(r, r.roomIndex, t); return true; }, close };
  boot();
})();
