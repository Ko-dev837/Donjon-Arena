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
  // ---- géométrie : viewBox carré 120×120, tout est centré sur (60, 60) = centre exact du badge (la lettre s'y place)
  const CX = 60, CY = 60;
  const f1 = (n) => (Math.round(n * 10) / 10).toString();
  const hexPts = (cx, cy, r) => [0, 1, 2, 3, 4, 5].map((i) => { const a = -Math.PI / 2 + i * Math.PI / 3; return f1(cx + Math.cos(a) * r) + ',' + f1(cy + Math.sin(a) * r); }).join(' ');
  const starPts = (cx, cy, n, r1, r2, rot) => { const o = []; for (let i = 0; i < n * 2; i++) { const a = (rot == null ? -Math.PI / 2 : rot) + i * Math.PI / n, r = i % 2 ? r2 : r1; o.push(f1(cx + Math.cos(a) * r) + ',' + f1(cy + Math.sin(a) * r)); } return o.join(' '); };
  const OUT = 'stroke="#070a12" stroke-width="2.6" stroke-linejoin="round"';
  const THIN = 'stroke="#070a12" stroke-width="1.8" stroke-linejoin="round"';
  const sc = (k, cy) => 'transform="translate(60 ' + (cy || 60) + ') scale(' + k + ') translate(-60 -' + (cy || 60) + ')"';
  const mirror = (inner) => inner + '<g transform="translate(120 0) scale(-1 1)">' + inner + '</g>';
  const defs = (c) => '<defs>'
    + '<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".48" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient>'
    + '<linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[2] + '"/><stop offset="1" stop-color="#0a0e1a"/></linearGradient>'
    + '<linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".1"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>'
    + '<radialGradient id="p" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="' + c[2] + '"/><stop offset=".6" stop-color="#0c1120"/><stop offset="1" stop-color="#05070e"/></radialGradient>'
    + '</defs>';
  // plaque centrale (identique pour tous les rangs) : la lettre du rang s'affiche dessus
  const plate = (c) => '<polygon points="' + hexPts(CX, CY, 24) + '" fill="url(#p)" stroke="' + c[3] + '" stroke-width="2.4" stroke-linejoin="round"/>'
    + '<polygon points="' + hexPts(CX, CY, 19.5) + '" fill="none" stroke="' + c[1] + '" stroke-opacity=".45" stroke-width="1"/>';
  // bouclier centré : y 14 → 106
  const SHIELD = 'M60 14 L98 26 L98 56 C98 81 82 97 60 106 C38 97 22 81 22 56 L22 26 Z';
  const shield = (c, k, cy) => '<g ' + sc(k || 1, cy) + '><path d="' + SHIELD + '" fill="url(#m)" ' + OUT + '/>'
    + '<path d="' + SHIELD + '" fill="url(#d)" ' + sc(0.84, 60) + '/>'
    + '<path d="M29 31 L60 21 L91 31" fill="none" stroke="url(#h)" stroke-width="2.4" stroke-linecap="round"/></g>';
  // cadre hexagonal biseauté
  const hexFrame = (c, r) => '<polygon points="' + hexPts(CX, CY, r) + '" fill="url(#m)" ' + OUT + '/>'
    + '<polygon points="' + hexPts(CX, CY, r * 0.85) + '" fill="url(#d)"/>'
    + '<polyline points="' + f1(CX - r * 0.8) + ',' + f1(CY - r * 0.42) + ' 60,' + f1(CY - r * 0.92) + ' ' + f1(CX + r * 0.8) + ',' + f1(CY - r * 0.42) + '" fill="none" stroke="url(#h)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
  // plume en forme de lentille, de la base B vers l'angle a (degrés, 180 = vers la gauche)
  const feather = (bx, by, len, a, w) => {
    const r = a * Math.PI / 180, dx = Math.cos(r), dy = Math.sin(r), tx = bx + dx * len, ty = by + dy * len;
    const mx = bx + dx * len * 0.55, my = by + dy * len * 0.55, px = -dy * w, py = dx * w;
    return 'M' + f1(bx) + ' ' + f1(by) + ' Q' + f1(mx + px) + ' ' + f1(my + py) + ' ' + f1(tx) + ' ' + f1(ty) + ' Q' + f1(mx - px) + ' ' + f1(my - py) + ' ' + f1(bx) + ' ' + f1(by) + 'Z';
  };
  const wing = (c, big) => {
    const F = big
      ? [[38, 50, 36, 214, 9], [35, 57, 40, 198, 9.5], [34, 64, 40, 182, 9.5], [34, 71, 35, 166, 9], [36, 78, 28, 150, 8]]
      : [[38, 54, 30, 212, 8.5], [35, 61, 33, 195, 9], [35, 68, 31, 178, 8.5], [37, 75, 25, 161, 8]];
    let s = '';
    F.forEach((f) => { s += '<path d="' + feather(f[0], f[1], f[2], f[3], f[4]) + '" fill="url(#m)" ' + THIN + '/>'; });
    s += '<ellipse cx="34" cy="' + (big ? 64 : 65) + '" rx="7" ry="' + (big ? 17 : 14) + '" fill="url(#d)" ' + THIN + '/>';
    return mirror(s);
  };
  const crown = (c, y) => '<path d="M43 ' + (y + 20) + ' L44.5 ' + (y + 5) + ' L52 ' + (y + 13) + ' L60 ' + y + ' L68 ' + (y + 13) + ' L75.5 ' + (y + 5) + ' L77 ' + (y + 20) + ' Z" fill="url(#m)" ' + THIN + '/>'
    + '<rect x="42" y="' + (y + 18) + '" width="36" height="6" rx="2" fill="url(#m)" ' + THIN + '/>'
    + '<circle cx="60" cy="' + (y + 21) + '" r="2.2" fill="#ffffff"/><circle cx="50" cy="' + (y + 21) + '" r="1.5" fill="' + c[3] + '"/><circle cx="70" cy="' + (y + 21) + '" r="1.5" fill="' + c[3] + '"/>'
    + '<circle cx="60" cy="' + (y + 1) + '" r="2.4" fill="' + c[3] + '" ' + THIN + '/>';
  // ruban sous le blason (équilibre visuel des insignes couronnés)
  const ribbon = (c) => '<path d="M30 96 L44 99 L44 109 L30 106 L35 101 Z M90 96 L76 99 L76 109 L90 106 L85 101 Z" fill="url(#d)" ' + THIN + '/>'
    + '<path d="M42 98 Q60 104 78 98 L78 108 Q60 114 42 108 Z" fill="url(#m)" ' + THIN + '/>';
  // couronne de lauriers (feuilles le long d'un arc)
  const laurel = (c) => {
    let s = '<path d="M' + f1(60 + 47 * Math.cos(1.95)) + ' ' + f1(62 + 47 * Math.sin(1.95)) + ' A47 47 0 0 1 ' + f1(60 + 47 * Math.cos(4.2)) + ' ' + f1(62 + 47 * Math.sin(4.2)) + '" fill="none" stroke="' + c[2] + '" stroke-width="2.4" stroke-linecap="round"/>';
    for (let k = 0; k < 7; k++) {
      const th = 2.0 + k * 0.34, ax = 60 + 47 * Math.cos(th), ay = 62 + 47 * Math.sin(th);
      const tx = -Math.sin(th), ty = Math.cos(th), nx = Math.cos(th), ny = Math.sin(th);
      [[0.75, 1], [-0.75, 0.85]].forEach(([q, sz]) => {
        let dx = -tx + nx * q, dy = -ty + ny * q; const L = Math.hypot(dx, dy); dx /= L; dy /= L;
        const cx = ax + dx * 6.5 * sz, cy = ay + dy * 6.5 * sz, rot = Math.atan2(dy, dx) * 180 / Math.PI - 90;
        s += '<ellipse cx="' + f1(cx) + '" cy="' + f1(cy) + '" rx="' + f1(3.6 * sz) + '" ry="' + f1(8 * sz) + '" transform="rotate(' + f1(rot) + ' ' + f1(cx) + ' ' + f1(cy) + ')" fill="url(#m)" ' + THIN + '/>';
      });
    }
    return mirror(s);
  };
  // brasier : 14 flammes légèrement inclinées autour du centre
  const blaze = (r1, r2) => { const o = []; for (let i = 0; i < 28; i++) { const a = -Math.PI / 2 + i * Math.PI / 14 + (i % 2 ? 0 : 0.12), r = i % 2 ? r2 : r1; o.push(f1(CX + Math.cos(a) * r) + ',' + f1(CY + Math.sin(a) * r)); } return o.join(' '); };
  const ART = {
    E: (c) => shield(c, 1) + '<circle cx="28.5" cy="31" r="2.3" fill="' + c[0] + '" ' + THIN + '/><circle cx="91.5" cy="31" r="2.3" fill="' + c[0] + '" ' + THIN + '/><circle cx="60" cy="99" r="2.3" fill="' + c[0] + '" ' + THIN + '/>' + plate(c),
    D: (c) => laurel(c) + shield(c, 0.86, 60) + plate(c),
    C: (c) => {
      const blade = (rot) => '<g transform="rotate(' + rot + ' 60 60)"><path d="M60 2 L65 12 L65 84 L55 84 L55 12 Z" fill="#e8eff7" ' + THIN + '/>'
        + '<path d="M60 11 V80" stroke="#93a6bd" stroke-width="1.6"/>'
        + '<rect x="44" y="84" width="32" height="7" rx="2.5" fill="url(#m)" ' + THIN + '/><rect x="56.5" y="91" width="7" height="13" rx="1.5" fill="' + c[2] + '" ' + THIN + '/>'
        + '<circle cx="60" cy="107.5" r="4.8" fill="url(#m)" ' + THIN + '/></g>';
      return blade(-45) + blade(45) + hexFrame(c, 35)
        + '<polygon points="60,24 64,29.5 60,35 56,29.5" fill="#ffffff" ' + THIN + '/>' + plate(c);
    },
    B: (c) => '<polygon points="' + starPts(CX, CY, 8, 57, 40) + '" fill="url(#m)" ' + OUT + '/>'
      + '<polygon points="' + starPts(CX, CY, 8, 50, 41) + '" fill="url(#d)" fill-opacity=".55"/>'
      + hexFrame(c, 38)
      + '<circle cx="60" cy="27.5" r="3.2" fill="#ffffff" ' + THIN + '/><circle cx="60" cy="92.5" r="2.6" fill="' + c[3] + '" ' + THIN + '/>' + plate(c),
    A: (c) => wing(c, false) + ribbon(c) + shield(c, 0.8, 62) + crown(c, 8) + plate(c),
    S: (c) => '<polygon points="' + blaze(58, 44) + '" fill="' + c[3] + '" ' + THIN + '/>'
      + '<polygon points="' + blaze(49, 40) + '" fill="#ffd2a0" fill-opacity=".55"/>'
      + wing(c, true) + ribbon(c) + shield(c, 0.8, 62) + crown(c, 9) + plate(c),
    Z: (c) => '<polygon points="' + starPts(CX, CY, 16, 59, 43) + '" fill="' + c[3] + '" fill-opacity=".9" ' + THIN + '/>'
      + '<circle cx="60" cy="60" r="47" fill="none" stroke="' + c[0] + '" stroke-width="1.6" stroke-dasharray="2.5 4"/>'
      + wing(c, true) + hexFrame(c, 38) + crown(c, 4)
      + '<polygon points="' + hexPts(CX, CY, 31) + '" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="1.2"/>' + plate(c),
  };
  function svg(r) {
    const k = ORDER.indexOf(r) >= 0 ? r : 'E', c = PAL[k];
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' + defs(c) + ART[k](c) + '</svg>';
  }
  const uri = (r) => 'url("data:image/svg+xml,' + encodeURIComponent(svg(r)).replace(/'/g, '%27') + '")';

  // ---------------------------------------------------------------- styles
  function injectCSS() {
    if (typeof document === 'undefined' || document.getElementById('rank-emblems-css')) return;
    let css = '.ds-rank{width:var(--sz)!important;height:var(--sz)!important;padding:0!important;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;line-height:1;font-weight:800;font-size:calc(var(--sz) * .34);color:#fff;'
      + 'text-shadow:0 0 6px var(--rk),0 0 2px #000,0 2px 0 rgba(0,0,0,.75)}'
      + '.ds-rank::before{clip-path:none!important;-webkit-clip-path:none!important;inset:0!important;background:var(--rk-art) center/contain no-repeat!important;filter:drop-shadow(0 2px 3px rgba(0,0,0,.55))}'
      + '.ds-rank::after{display:none!important}'
      + '.ds-rank--xs{font-size:calc(var(--sz) * .42)}.ds-rank--xl,.ds-rank--lg{letter-spacing:.02em}'
      + '.ds-rank[data-rank="A"]::before,.ds-rank[data-rank="S"]::before{filter:drop-shadow(0 0 4px var(--rk)) drop-shadow(0 2px 3px rgba(0,0,0,.55))}'
      + '.ds-rank[data-rank="Z"]::before{filter:drop-shadow(0 0 6px #ffd34a) drop-shadow(0 2px 3px rgba(0,0,0,.55));animation:rkZ 3.2s ease-in-out infinite}'
      + '@keyframes rkZ{0%,100%{filter:drop-shadow(0 0 4px #ffd34a) drop-shadow(0 2px 3px rgba(0,0,0,.55))}50%{filter:drop-shadow(0 0 12px #fff0a0) drop-shadow(0 2px 3px rgba(0,0,0,.55))}}';
    ORDER.forEach((r) => { css += '.ds-rank[data-rank="' + r + '"]{--rk-art:' + uri(r) + '}'; });
    css += RANKS_PANEL_CSS;
    const st = document.createElement('style'); st.id = 'rank-emblems-css'; st.textContent = css; document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- onglet « Rangs »
  const RANKS_PANEL_CSS = ''
    + '.rkx-panel{display:flex;flex-direction:column;gap:12px}'
    + '.rkx-hero{display:flex;gap:14px;align-items:center;padding:14px;border-radius:16px;background:radial-gradient(120% 140% at 0% 0%,color-mix(in srgb,var(--rkc) 28%,transparent),rgba(10,14,26,.85) 60%);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--rkc) 45%,transparent)}'
    + '.rkx-hero .rkx-big .ds-rank{--sz:84px}'
    + '.rkx-hero h3{margin:0;font-family:var(--ds-font-display);font-size:20px;color:#fff}.rkx-hero p{margin:4px 0 0;color:var(--ds-text-2,#b8c0d8);font-size:13px;line-height:1.35}'
    + '.rkx-next{margin-top:8px;display:flex;flex-direction:column;gap:5px}'
    + '.rkx-req{display:grid;grid-template-columns:18px 1fr auto;gap:6px;align-items:center;font-size:12.5px;color:var(--ds-text-2,#b8c0d8)}.rkx-req i{font-style:normal;font-weight:800;color:#7a8299}.rkx-req.ok i{color:#4fd17a}.rkx-req.ok span{color:#e8ecf8}'
    + '.rkx-req b{font-family:var(--ds-font-display);font-size:11.5px;color:#e8ecf8}'
    + '.rkx-bar{grid-column:2/4;height:4px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}.rkx-bar>span{display:block;height:100%;background:var(--rkc);border-radius:3px}'
    + '.rkx-ladder{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}'
    + '.rkx-card{position:relative;display:flex;gap:12px;padding:12px;border-radius:14px;background:rgba(12,16,30,.82);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}'
    + '.rkx-card.cur{box-shadow:inset 0 0 0 2px var(--rkc),0 0 18px color-mix(in srgb,var(--rkc) 40%,transparent)}'
    + '.rkx-card.lock{opacity:.72}.rkx-card.lock .rkx-em{filter:grayscale(.75) brightness(.8)}'
    + '.rkx-em .ds-rank{--sz:56px}.rkx-body{min-width:0;flex:1}'
    + '.rkx-ttl{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.rkx-ttl b{font-family:var(--ds-font-display);font-size:15px;color:#fff}.rkx-ttl small{color:var(--rkc);font-weight:700;font-size:12px}'
    + '.rkx-st{margin-left:auto;font-size:10.5px;font-weight:800;letter-spacing:.06em;padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.08);color:#b8c0d8}'
    + '.rkx-card.done .rkx-st{background:rgba(79,209,122,.16);color:#7dffa8}.rkx-card.cur .rkx-st{background:var(--rkc);color:#0a0d16}'
    + '.rkx-desc{margin:4px 0 6px;font-size:12px;color:var(--ds-text-2,#aab2c8);line-height:1.35}'
    + '.rkx-chips{display:flex;flex-wrap:wrap;gap:4px}.rkx-chips span{font-size:11px;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.06);color:#d8deef}'
    + '.rkx-chips.bn span{background:color-mix(in srgb,var(--rkc) 16%,transparent);color:#fff}'
    + '.rkx-sec{font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#7a8299;margin:6px 0 3px}'
    + '.rkx-sum{display:none;font-size:11.5px;color:var(--ds-text-2,#aab2c8);margin-top:3px}.rkx-sum em{font-style:normal;color:var(--rkc)}'
    + '@media (max-width:899px),(max-height:520px){.rkx-card.mini:not(.open) .rkx-sec,.rkx-card.mini:not(.open) .rkx-chips,.rkx-card.mini:not(.open) .rkx-desc{display:none}.rkx-card.mini:not(.open) .rkx-sum{display:block}.rkx-card.mini{cursor:pointer}.rkx-card.mini:not(.open) .rkx-em .ds-rank{--sz:40px}}'
    + '@media (max-height:520px) and (orientation:landscape){.rkx-hero .rkx-big .ds-rank{--sz:60px}.rkx-ladder{grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}.rkx-em .ds-rank{--sz:44px}.rkx-desc{display:none}}';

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
    let h = '<div class="rkx-panel">';
    h += '<div class="rkx-hero" style="--rkc:' + esc(curDef.color) + '"><div class="rkx-big">' + badge(cur, 'xl') + '</div><div style="min-width:0;flex:1">'
      + '<h3>' + esc(curDef.name) + (curDef.short && curDef.short !== cur ? ' — ' + esc(curDef.short) : '') + '</h3><p>' + esc(curDef.desc) + '</p>';
    if (nx && reqs.length) {
      const done = reqs.filter((r) => r.done).length;
      h += '<div class="rkx-sec">Vers le rang ' + esc(nx) + ' · ' + done + ' / ' + reqs.length + '</div><div class="rkx-next">';
      reqs.forEach((r) => {
        const v = r.need ? Math.max(0, Math.min(1, (r.cur || 0) / r.need)) : (r.done ? 1 : 0);
        h += '<div class="rkx-req' + (r.done ? ' ok' : '') + '"><i>' + (r.done ? '✓' : '•') + '</i><span>' + esc(r.label) + '</span><b>' + (r.need > 1 ? esc(Math.min(r.cur || 0, r.need)) + ' / ' + esc(r.need) : (r.done ? 'OK' : '—')) + '</b>'
          + (r.need > 1 ? '<div class="rkx-bar"><span style="width:' + Math.round(v * 100) + '%"></span></div>' : '') + '</div>';
      });
      h += '</div>';
    } else if (!nx) h += '<div class="rkx-sec">Rang maximal atteint. Le monde plie devant vous.</div>';
    h += '</div></div>';
    h += '<div class="ds-section-title">Tous les rangs</div><div class="rkx-ladder">';
    ORDER.forEach((id, i) => {
      const d = defs.find((x) => x.id === id) || { id, name: 'Rang ' + id, color: '#9aa3ad' };
      const st = i < ci ? 'done' : i === ci ? 'cur' : 'lock';
      const lbl = st === 'done' ? 'ATTEINT' : st === 'cur' ? 'ACTUEL' : 'VERROUILLÉ';
      const req = reqChips(d.requirements), bn = bonusChips(d.bonus || {}), rw = rewardChips(d.rewards);
      // sur téléphone, seuls le rang actuel et le suivant sont dépliés ; les autres s'ouvrent d'une touche
      const mini = !(i === ci || i === ci + 1);
      const summ = (bn.length ? bn.slice(0, 2).join(' · ') : (req.length ? req.slice(0, 2).join(' · ') : ''));
      h += '<div class="rkx-card ' + st + (mini ? ' mini' : '') + '" style="--rkc:' + esc(d.color) + '"><div class="rkx-em">' + badge(id, 'lg') + '</div><div class="rkx-body">'
        + '<div class="rkx-ttl"><b>' + esc(d.name) + '</b>' + (d.short && d.short !== id ? '<small>' + esc(d.short) + '</small>' : '') + '<span class="rkx-st">' + lbl + '</span></div>'
        + (d.desc ? '<div class="rkx-desc">' + esc(d.desc) + '</div>' : '')
        + (mini && summ ? '<div class="rkx-sum">' + esc(summ) + ' <em>· détails</em></div>' : '')
        + (req.length ? '<div class="rkx-sec">Conditions</div><div class="rkx-chips">' + req.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '<div class="rkx-sec">Rang de départ</div>')
        + (bn.length ? '<div class="rkx-sec">Bonus permanents</div><div class="rkx-chips bn">' + bn.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '')
        + (rw.length ? '<div class="rkx-sec">Récompenses de promotion</div><div class="rkx-chips">' + rw.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '')
        + '</div></div>';
    });
    h += '</div></div>';
    container.innerHTML = h;
    container.querySelectorAll('.rkx-card.mini').forEach((c) => c.addEventListener('click', () => c.classList.toggle('open')));
  }
  const PANEL = { id: 'rangs', title: 'Rangs', icon: 'crown', order: 2.5, visible: () => true, render: (c, p) => render(c, p) };

  function boot() {
    injectCSS();
    try { if (G.UI && G.UI.registerPanel) G.UI.registerPanel(PANEL); else if (G.Panels && G.Panels.register) G.Panels.register(PANEL.id, PANEL); } catch (e) { console.error('[Rangs] panneau', e); }
  }
  G.RankEmblems = { svg, uri, render, ORDER };
  if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
