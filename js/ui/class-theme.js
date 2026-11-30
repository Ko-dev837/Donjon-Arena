/* =====================================================================
   Donjon Arena 3D — js/ui/class-theme.js
   Couleurs de l'interface selon la classe du héros : accent, accent secondaire, fonds, lignes, lueurs.
   Les jetons du design system (css/ds.css) sont redéfinis sur <html> ; tout le CSS les lit déjà.
   ===================================================================== */
window.G = window.G || {};
(function () {
  'use strict';
  const G = window.G;

  // a = accent principal, b = accent secondaire (barre d'XP, lueurs, titres), mp = barre de mana
  const PAL = {
    Guerrier:      { a: '#4d9bff', b: '#ffb347', mp: ['#2a6bff', '#5ab0ff'], name: 'Acier & bronze' },
    Mage:          { a: '#b47aff', b: '#46d4ff', mp: ['#6a3aff', '#b47aff'], name: 'Arcane' },
    Voleur:        { a: '#2ed3b7', b: '#c6f26b', mp: ['#14907c', '#2ed3b7'], name: 'Toits de minuit' },
    Assassin:      { a: '#ff4d6a', b: '#b06bff', mp: ['#7a1fd0', '#c05cff'], name: 'Lame écarlate' },
    Archer:        { a: '#5fd36a', b: '#f0c75e', mp: ['#2a8a3c', '#5fd36a'], name: 'Sylve' },
    Paladin:       { a: '#ffcf4a', b: '#7cc8ff', mp: ['#c7901a', '#ffd76a'], name: 'Lumière sacrée' },
    Elementaliste: { a: '#5ad1ff', b: '#ff8a3d', mp: ['#2a6bff', '#5ad1ff'], name: 'Tempête' },
    Necromancien:  { a: '#9a6bff', b: '#4de8c8', mp: ['#4a1fb0', '#9a6bff'], name: 'Monarque des ombres' },
  };
  const BASE = { bg0: '#060912', bg1: '#0b1122', bg2: '#111a33', bg3: '#18233f' };
  const KEYS = ['--ds-accent', '--ds-accent-rgb', '--ds-accent-2', '--ds-accent-2-rgb', '--ds-line-rgb', '--ds-bg-0', '--ds-bg-1', '--ds-bg-2', '--ds-bg-3',
    '--ds-glass', '--ds-glass-strong', '--ds-xp-a', '--ds-xp-b', '--ds-mp-a', '--ds-mp-b', '--cls-a', '--cls-b',
    '--ds-accent-pale', '--ds-accent-hi', '--ds-accent-mid', '--ds-accent-lo', '--ds-accent-deep', '--ds-accent-on'];

  const hex = (h) => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
  const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (x, y, t) => { const a = hex(x), b = hex(y); return toHex(a.map((v, i) => v + (b[i] - v) * t)); };
  const rgb = (h) => hex(h).join(', ');

  let current = null;
  function enabled() {
    try { return !(G.settings && G.settings.classTheme === false); } catch (e) { return true; }
  }
  function apply(cls) {
    const root = document.documentElement;
    const P = enabled() ? PAL[cls] : null;
    const key = P ? cls : null;
    if (key === current) return;
    current = key;
    if (!P) {
      KEYS.forEach((k) => root.style.removeProperty(k));
      delete root.dataset.cls; setMeta(BASE.bg0);
      return;
    }
    const bg0 = mix(BASE.bg0, P.a, 0.05), bg1 = mix(BASE.bg1, P.a, 0.07), bg2 = mix(BASE.bg2, P.a, 0.09), bg3 = mix(BASE.bg3, P.a, 0.1);
    const set = (k, v) => root.style.setProperty(k, v);
    set('--ds-accent', P.a); set('--ds-accent-rgb', rgb(P.a));
    set('--ds-accent-2', P.b); set('--ds-accent-2-rgb', rgb(P.b));
    set('--ds-line-rgb', rgb(mix(P.a, '#ffffff', 0.35)));
    set('--ds-bg-0', bg0); set('--ds-bg-1', bg1); set('--ds-bg-2', bg2); set('--ds-bg-3', bg3);
    set('--ds-glass', 'rgba(' + rgb(mix('#0d1428', P.a, 0.07)) + ', .78)');
    set('--ds-glass-strong', 'rgba(' + rgb(mix('#090e1e', P.a, 0.06)) + ', .92)');
    set('--ds-xp-a', mix(P.b, '#ffffff', 0.15)); set('--ds-xp-b', mix(P.b, '#000000', 0.25));
    set('--ds-mp-a', P.mp[1]); set('--ds-mp-b', P.mp[0]);
    set('--cls-a', P.a); set('--cls-b', P.b);
    // nuances pour les boutons principaux (dégradé clair → foncé) et la bannière par défaut
    set('--ds-accent-pale', mix(P.a, '#ffffff', 0.7)); set('--ds-accent-hi', mix(P.a, '#ffffff', 0.28)); set('--ds-accent-mid', P.a);
    set('--ds-accent-lo', mix(P.a, '#000000', 0.28)); set('--ds-accent-deep', mix(bg3, P.a, 0.38)); set('--ds-accent-on', mix(P.a, '#000000', 0.88));
    root.dataset.cls = cls;
    setMeta(bg0);
  }
  function setMeta(c) {
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', c);
  }
  function heroClass() {
    try { const p = G.game && G.game.profile; return p && p.classe ? p.classe : null; } catch (e) { return null; }
  }
  function refresh() { apply(heroClass()); }

  function init() {
    refresh();
    if (G.bus) ['profileChanged', 'classChanged', 'screen', 'runStart', 'settingsChanged'].forEach((ev) => G.bus.on(ev, () => setTimeout(refresh, 0)));
    setInterval(refresh, 1500); // filet de sécurité (chargement de sauvegarde, changement de héros)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);

  G.ClassTheme = { PAL, apply, refresh, get current() { return current; } };
})();
