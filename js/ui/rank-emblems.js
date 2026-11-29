window.G = window.G || {};
/* =====================================================================
   js/ui/rank-emblems.js — insignes de rang dessinés (E → Z) + onglet « Rangs »
   · Chaque rang a son emblème, de plus en plus orné : bouclier de fer (E), lauriers (D),
     lames croisées (C), étoile (B), couronne ailée (A), ailes de feu (S), soleil royal (Z).
   · Les emblèmes remplacent le fond de TOUS les badges .ds-rank (CSS injecté) : aucun autre fichier à changer.
   · Onglet du camp « Rangs » : tous les rangs, conditions, bonus, récompenses et progression.
   ===================================================================== */
(() => {
  'use strict';
  const G = window.G;
  const ORDER = ['E', 'D', 'C', 'B', 'A', 'S', 'Z'];
  // [clair, base, sombre, éclat]
  const PAL = {
    E: ['#f1f4f7', '#9aa4ae', '#454e57', '#c9d1d9'],
    D: ['#c8ffd9', '#45c870', '#135c2b', '#7dffa8'],
    C: ['#d2ecff', '#3a9df2', '#0d417f', '#7cc8ff'],
    B: ['#f3d8ff', '#a64bf0', '#3f0e70', '#d590ff'],
    A: ['#ffe6b8', '#ff8a1a', '#8a3300', '#ffc060'],
    S: ['#ffd0d0', '#ff3d3d', '#7a0710', '#ff8a8a'],
    Z: ['#fffbe0', '#ffd34a', '#9a6200', '#fff2a0'],
  };
  const CX = 60, CY = 70;
  const hexPts = (cx, cy, r) => [0, 1, 2, 3, 4, 5].map((i) => { const a = -Math.PI / 2 + i * Math.PI / 3; return (cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r).toFixed(1); }).join(' ');
  const starPts = (cx, cy, n, r1, r2, rot) => { const o = []; for (let i = 0; i < n * 2; i++) { const a = (rot || -Math.PI / 2) + i * Math.PI / n, r = i % 2 ? r2 : r1; o.push((cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r).toFixed(1)); } return o.join(' '); };
  const OUT = 'stroke="#090c15" stroke-width="3" stroke-linejoin="round"';
  const defs = (c) => '<defs>'
    + '<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".45" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient>'
    + '<linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient>'
    + '<radialGradient id="p" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="' + c[2] + '"/><stop offset=".55" stop-color="#0d1322"/><stop offset="1" stop-color="#05080f"/></radialGradient>'
    + '</defs>';
  // plaque centrale où s'affiche la lettre (identique pour tous les rangs)
  const plate = (c) => '<polygon points="' + hexPts(CX, CY, 27) + '" fill="url(#p)" stroke="' + c[3] + '" stroke-width="2.4"/>'
    + '<polygon points="' + hexPts(CX, CY, 22.5) + '" fill="none" stroke="' + c[1] + '" stroke-opacity=".35" stroke-width="1"/>';
  const shield = (y0) => 'M60 ' + y0 + ' L97 ' + (y0 + 12) + ' L97 70 C97 95 80 111 60 120 C40 111 23 95 23 70 L23 ' + (y0 + 12) + ' Z';
  const wingL = 'M30 58 C20 44 9 37 1 37 C4 46 7 51 12 56 C6 57 3 61 2 67 C8 67 13 67 18 69 C13 73 11 77 11 84 C18 80 24 78 30 76 Z';
  const wingFeathers = (c) => '<path d="M28 60 C20 52 12 47 6 45 M27 66 C19 63 12 62 6 62 M27 72 C21 72 17 74 13 77" fill="none" stroke="' + c[2] + '" stroke-width="1.6" stroke-linecap="round"/>';
  const wings = (c, big) => {
    const s = big ? 'transform="translate(-4 -6) scale(1.07)"' : '';
    const one = '<g ' + s + '><path d="' + wingL + '" fill="url(#m)" ' + OUT + '/>' + wingFeathers(c) + '</g>';
    return one + '<g transform="translate(120 0) scale(-1 1)">' + one + '</g>';
  };
  const crown = (c, y, w, gems) => {
    const k = w / 36, X = (x) => (CX + (x - 60) * k).toFixed(1), Y = (yy) => (y + (yy - 30) * k).toFixed(1);
    let s = '<path d="M' + X(42) + ' ' + Y(30) + ' L' + X(44) + ' ' + Y(14) + ' L' + X(52) + ' ' + Y(23) + ' L' + X(60) + ' ' + Y(8) + ' L' + X(68) + ' ' + Y(23) + ' L' + X(76) + ' ' + Y(14) + ' L' + X(78) + ' ' + Y(30) + ' Z" fill="url(#m)" ' + OUT + '/>';
    if (gems) s += '<circle cx="' + X(60) + '" cy="' + Y(20) + '" r="' + (2.6 * k).toFixed(1) + '" fill="#ffffff"/><circle cx="' + X(48) + '" cy="' + Y(25) + '" r="' + (1.8 * k).toFixed(1) + '" fill="' + c[3] + '"/><circle cx="' + X(72) + '" cy="' + Y(25) + '" r="' + (1.8 * k).toFixed(1) + '" fill="' + c[3] + '"/>';
    return s;
  };
  const shine = '<path d="M34 40 L60 31 L86 40" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>';
  const ART = {
    E: (c) => '<path d="' + shield(20) + '" fill="url(#m)" ' + OUT + '/>' + shine
      + '<circle cx="33" cy="38" r="2.2" fill="' + c[2] + '"/><circle cx="87" cy="38" r="2.2" fill="' + c[2] + '"/><circle cx="60" cy="112" r="2.2" fill="' + c[2] + '"/>' + plate(c),
    D: (c) => {
      let leaves = '';
      [[27, 108, -40], [17, 95, -22], [11, 80, -8], [10, 64, 6], [13, 49, 20], [20, 36, 34]].forEach(([x, y, r]) => { leaves += '<ellipse cx="' + x + '" cy="' + y + '" rx="5" ry="10.5" transform="rotate(' + r + ' ' + x + ' ' + y + ')" fill="url(#m)" stroke="#090c15" stroke-width="1.8"/>'; });
      leaves += '<path d="M30 116 C14 100 8 76 18 34" fill="none" stroke="' + c[2] + '" stroke-width="2.4" stroke-linecap="round"/>';
      return leaves + '<g transform="translate(120 0) scale(-1 1)">' + leaves + '</g>'
        + '<path d="' + shield(22) + '" fill="url(#m)" ' + OUT + '/>' + shine + plate(c);
    },
    C: (c) => {
      const blade = (rot) => '<g transform="rotate(' + rot + ' 60 70)"><rect x="57" y="4" width="6" height="104" rx="2" fill="#dfe8f2" stroke="#090c15" stroke-width="2"/><rect x="47" y="96" width="26" height="6" rx="2" fill="url(#d)" stroke="#090c15" stroke-width="2"/><rect x="57.5" y="102" width="5" height="14" rx="2" fill="' + c[2] + '" stroke="#090c15" stroke-width="1.6"/></g>';
      return blade(-38) + blade(38)
        + '<polygon points="' + hexPts(CX, CY, 41) + '" fill="url(#m)" ' + OUT + '/>'
        + '<polygon points="60,16 67,27 60,34 53,27" fill="#ffffff" stroke="#090c15" stroke-width="2"/>' + plate(c);
    },
    B: (c) => '<polygon points="' + starPts(CX, CY, 8, 56, 38) + '" fill="url(#d)" ' + OUT + '/>'
      + '<polygon points="' + starPts(CX, CY, 8, 48, 40, -Math.PI / 2 + Math.PI / 8) + '" fill="' + c[3] + '" fill-opacity=".35"/>'
      + '<polygon points="' + hexPts(CX, CY, 38) + '" fill="url(#m)" ' + OUT + '/>'
      + '<circle cx="60" cy="25" r="3.4" fill="#ffffff" stroke="#090c15" stroke-width="1.6"/>' + plate(c),
    A: (c) => wings(c, false)
      + '<path d="' + shield(30) + '" fill="url(#m)" ' + OUT + '/>' + crown(c, 32, 34, true)
      + '<path d="M36 48 L60 40 L84 48" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>' + plate(c),
    S: (c) => '<path d="M60 0 C68 10 70 16 66 22 C72 20 74 14 74 10 C80 20 76 30 68 34 L52 34 C44 30 40 20 46 10 C46 14 48 20 54 22 C50 16 52 10 60 0 Z" fill="' + c[3] + '" stroke="#090c15" stroke-width="2"/>'
      + wings(c, true)
      + '<path d="' + shield(30) + '" fill="url(#m)" ' + OUT + '/>' + crown(c, 33, 38, true)
      + '<path d="M36 48 L60 40 L84 48" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>' + plate(c),
    Z: (c) => '<polygon points="' + starPts(CX, CY, 16, 62, 40) + '" fill="' + c[3] + '" fill-opacity=".85" stroke="#090c15" stroke-width="2"/>'
      + '<circle cx="60" cy="70" r="44" fill="none" stroke="' + c[0] + '" stroke-width="2" stroke-dasharray="3 5"/>'
      + wings(c, true)
      + '<polygon points="' + hexPts(CX, CY, 40) + '" fill="url(#m)" ' + OUT + '/>'
      + '<polygon points="' + hexPts(CX, CY, 34) + '" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.6"/>'
      + crown(c, 31, 42, true) + plate(c),
  };
  function svg(r) {
    const k = ORDER.indexOf(r) >= 0 ? r : 'E', c = PAL[k];
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130">' + defs(c) + ART[k](c) + '</svg>';
  }
  const uri = (r) => 'url("data:image/svg+xml,' + encodeURIComponent(svg(r)).replace(/'/g, '%27') + '")';

  // ---------------------------------------------------------------- styles
  function injectCSS() {
    if (typeof document === 'undefined' || document.getElementById('rank-emblems-css')) return;
    let css = '.ds-rank{font-weight:800;font-size:calc(var(--sz) * .36);padding-top:calc(var(--sz) * .08);color:#fff;'
      + 'text-shadow:0 0 6px var(--rk),0 0 2px #000,0 2px 0 rgba(0,0,0,.75)}'
      + '.ds-rank::before{clip-path:none!important;-webkit-clip-path:none!important;inset:0!important;background:var(--rk-art) center/contain no-repeat!important;filter:drop-shadow(0 2px 3px rgba(0,0,0,.55))}'
      + '.ds-rank::after{display:none!important}'
      + '.ds-rank--xs{font-size:calc(var(--sz) * .4)}.ds-rank--xl,.ds-rank--lg{letter-spacing:.02em}'
      + '.ds-rank[data-rank="A"]::before,.ds-rank[data-rank="S"]::before{filter:drop-shadow(0 0 4px var(--rk)) drop-shadow(0 2px 3px rgba(0,0,0,.55))}'
      + '.ds-rank[data-rank="Z"]::before{filter:drop-shadow(0 0 6px #ffd34a) drop-shadow(0 2px 3px rgba(0,0,0,.55));animation:rkZ 3.2s ease-in-out infinite}'
      + '@keyframes rkZ{0%,100%{filter:drop-shadow(0 0 4px #ffd34a) drop-shadow(0 2px 3px rgba(0,0,0,.55))}50%{filter:drop-shadow(0 0 12px #fff0a0) drop-shadow(0 2px 3px rgba(0,0,0,.55))}}';
    ORDER.forEach((r) => { css += '.ds-rank[data-rank="' + r + '"]{--rk-art:' + uri(r) + '}'; });
    css += RANKS_PANEL_CSS;
    const st = document.createElement('style'); st.id = 'rank-emblems-css'; st.textContent = css; document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- onglet « Rangs »
  const RANKS_PANEL_CSS = ''
    + '.rk-panel{display:flex;flex-direction:column;gap:12px}'
    + '.rk-hero{display:flex;gap:14px;align-items:center;padding:14px;border-radius:16px;background:radial-gradient(120% 140% at 0% 0%,color-mix(in srgb,var(--rkc) 28%,transparent),rgba(10,14,26,.85) 60%);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--rkc) 45%,transparent)}'
    + '.rk-hero .rk-big .ds-rank{--sz:84px}'
    + '.rk-hero h3{margin:0;font-family:var(--ds-font-display);font-size:20px;color:#fff}.rk-hero p{margin:4px 0 0;color:var(--ds-text-2,#b8c0d8);font-size:13px;line-height:1.35}'
    + '.rk-next{margin-top:8px;display:flex;flex-direction:column;gap:5px}'
    + '.rk-req{display:grid;grid-template-columns:18px 1fr auto;gap:6px;align-items:center;font-size:12.5px;color:var(--ds-text-2,#b8c0d8)}.rk-req i{font-style:normal;font-weight:800;color:#7a8299}.rk-req.ok i{color:#4fd17a}.rk-req.ok span{color:#e8ecf8}'
    + '.rk-req b{font-family:var(--ds-font-display);font-size:11.5px;color:#e8ecf8}'
    + '.rk-bar{grid-column:2/4;height:4px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}.rk-bar>span{display:block;height:100%;background:var(--rkc);border-radius:3px}'
    + '.rk-ladder{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}'
    + '.rk-card{position:relative;display:flex;gap:12px;padding:12px;border-radius:14px;background:rgba(12,16,30,.82);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}'
    + '.rk-card.cur{box-shadow:inset 0 0 0 2px var(--rkc),0 0 18px color-mix(in srgb,var(--rkc) 40%,transparent)}'
    + '.rk-card.lock{opacity:.72}.rk-card.lock .rk-em{filter:grayscale(.75) brightness(.8)}'
    + '.rk-em .ds-rank{--sz:56px}.rk-body{min-width:0;flex:1}'
    + '.rk-ttl{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.rk-ttl b{font-family:var(--ds-font-display);font-size:15px;color:#fff}.rk-ttl small{color:var(--rkc);font-weight:700;font-size:12px}'
    + '.rk-st{margin-left:auto;font-size:10.5px;font-weight:800;letter-spacing:.06em;padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.08);color:#b8c0d8}'
    + '.rk-card.done .rk-st{background:rgba(79,209,122,.16);color:#7dffa8}.rk-card.cur .rk-st{background:var(--rkc);color:#0a0d16}'
    + '.rk-desc{margin:4px 0 6px;font-size:12px;color:var(--ds-text-2,#aab2c8);line-height:1.35}'
    + '.rk-chips{display:flex;flex-wrap:wrap;gap:4px}.rk-chips span{font-size:11px;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.06);color:#d8deef}'
    + '.rk-chips.bn span{background:color-mix(in srgb,var(--rkc) 16%,transparent);color:#fff}'
    + '.rk-sec{font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#7a8299;margin:6px 0 3px}'
    + '@media (max-height:520px) and (orientation:landscape){.rk-hero .rk-big .ds-rank{--sz:60px}.rk-ladder{grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}.rk-em .ds-rank{--sz:44px}.rk-desc{display:none}}';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k]));
  const badge = (r, sz) => (G.UI && G.UI.rankBadge) ? G.UI.rankBadge(r, sz) : '<span class="ds-rank ds-rank--' + sz + '" data-rank="' + r + '">' + r + '</span>';
  const pct = (v) => Math.round(v * 100);
  function bonusChips(b) {
    const o = [];
    if (b.pvMult) o.push('PV +' + pct(b.pvMult) + ' %');
    if (b.dmg) o.push('Dégâts +' + pct(b.dmg) + ' %');
    if (b.crit) o.push('Critique +' + (b.crit * 100).toFixed(1).replace('.0', '') + ' %');
    if (b.defense) o.push('Défense +' + b.defense);
    if (b.xpMult) o.push('XP +' + pct(b.xpMult) + ' %');
    if (b.goldMult) o.push('Or +' + pct(b.goldMult) + ' %');
    if (b.lootLuck) o.push('Chance de butin +' + pct(b.lootLuck) + ' %');
    if (b.cdr) o.push('Recharge −' + pct(b.cdr) + ' %');
    if (b.minionCap) o.push('+' + b.minionCap + ' invocation' + (b.minionCap > 1 ? 's' : ''));
    return o;
  }
  function reqChips(R) {
    const o = [];
    if (!R) return o;
    if (R.level > 1) o.push('Niveau ' + R.level);
    if (R.power) o.push('Puissance ' + R.power);
    if (R.bossesKilled) o.push(R.bossesKilled + ' boss');
    if (R.dungeonsCleared) o.push(R.dungeonsCleared.count + ' donjons rang ' + R.dungeonsCleared.rank + '+');
    if (R.achievements && R.achievements.count) o.push(R.achievements.count + ' succès');
    if (R.trialId) o.push('Épreuve de promotion');
    return o;
  }
  function rewardChips(w) {
    const o = [];
    if (!w) return o;
    if (w.skillPoints) o.push(w.skillPoints + ' pts de compétence');
    if (w.attrPoints) o.push(w.attrPoints + ' pts d\'attribut');
    if (w.gold) o.push(w.gold.toLocaleString('fr-FR') + ' or');
    if (w.aura && w.aura !== 'none') o.push('Aura ' + w.aura);
    return o;
  }
  function render(container, profile) {
    const p = profile || (G.game && G.game.profile) || {};
    const defs = (G.RANKS || []).slice();
    const cur = (G.Ranks && G.Ranks.current) ? G.Ranks.current(p) : (p.rank || 'E');
    const ci = ORDER.indexOf(cur);
    const curDef = defs.find((d) => d.id === cur) || { id: cur, name: 'Rang ' + cur, short: '', color: '#9aa3ad', desc: '' };
    let reqs = [];
    try { reqs = G.Ranks && G.Ranks.nextRequirements ? G.Ranks.nextRequirements(p) : []; } catch (e) { reqs = []; }
    const nx = ORDER[ci + 1];
    let h = '<div class="rk-panel">';
    h += '<div class="rk-hero" style="--rkc:' + esc(curDef.color) + '"><div class="rk-big">' + badge(cur, 'xl') + '</div><div style="min-width:0;flex:1">'
      + '<h3>' + esc(curDef.name) + (curDef.short && curDef.short !== cur ? ' — ' + esc(curDef.short) : '') + '</h3><p>' + esc(curDef.desc) + '</p>';
    if (nx && reqs.length) {
      const done = reqs.filter((r) => r.done).length;
      h += '<div class="rk-sec">Vers le rang ' + esc(nx) + ' · ' + done + ' / ' + reqs.length + '</div><div class="rk-next">';
      reqs.forEach((r) => {
        const v = r.need ? Math.max(0, Math.min(1, (r.cur || 0) / r.need)) : (r.done ? 1 : 0);
        h += '<div class="rk-req' + (r.done ? ' ok' : '') + '"><i>' + (r.done ? '✓' : '•') + '</i><span>' + esc(r.label) + '</span><b>' + (r.need > 1 ? esc(Math.min(r.cur || 0, r.need)) + ' / ' + esc(r.need) : (r.done ? 'OK' : '—')) + '</b>'
          + (r.need > 1 ? '<div class="rk-bar"><span style="width:' + Math.round(v * 100) + '%"></span></div>' : '') + '</div>';
      });
      h += '</div>';
    } else if (!nx) h += '<div class="rk-sec">Rang maximal atteint. Le monde plie devant vous.</div>';
    h += '</div></div>';
    h += '<div class="ds-section-title">Tous les rangs</div><div class="rk-ladder">';
    ORDER.forEach((id, i) => {
      const d = defs.find((x) => x.id === id) || { id, name: 'Rang ' + id, color: '#9aa3ad' };
      const st = i < ci ? 'done' : i === ci ? 'cur' : 'lock';
      const lbl = st === 'done' ? 'ATTEINT' : st === 'cur' ? 'ACTUEL' : 'VERROUILLÉ';
      const req = reqChips(d.requirements), bn = bonusChips(d.bonus || {}), rw = rewardChips(d.rewards);
      h += '<div class="rk-card ' + st + '" style="--rkc:' + esc(d.color) + '"><div class="rk-em">' + badge(id, 'lg') + '</div><div class="rk-body">'
        + '<div class="rk-ttl"><b>' + esc(d.name) + '</b>' + (d.short && d.short !== id ? '<small>' + esc(d.short) + '</small>' : '') + '<span class="rk-st">' + lbl + '</span></div>'
        + (d.desc ? '<div class="rk-desc">' + esc(d.desc) + '</div>' : '')
        + (req.length ? '<div class="rk-sec">Conditions</div><div class="rk-chips">' + req.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '<div class="rk-sec">Rang de départ</div>')
        + (bn.length ? '<div class="rk-sec">Bonus permanents</div><div class="rk-chips bn">' + bn.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '')
        + (rw.length ? '<div class="rk-sec">Récompenses de promotion</div><div class="rk-chips">' + rw.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '')
        + '</div></div>';
    });
    h += '</div></div>';
    container.innerHTML = h;
  }
  const PANEL = { id: 'rangs', title: 'Rangs', icon: 'crown', order: 2.5, visible: () => true, render: (c, p) => render(c, p) };

  function boot() {
    injectCSS();
    try { if (G.UI && G.UI.registerPanel) G.UI.registerPanel(PANEL); else if (G.Panels && G.Panels.register) G.Panels.register(PANEL.id, PANEL); } catch (e) { console.error('[Rangs] panneau', e); }
  }
  G.RankEmblems = { svg, uri, render, ORDER };
  if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
