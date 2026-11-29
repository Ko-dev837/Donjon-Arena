window.G = window.G || {};
/* =====================================================================
   js/content-plus2-lib.js — constructeur des 28 donjons supplémentaires (4 par rang, E → Z)
   Un donjon = une fiche compacte (js/content-plus2-*.js) que ce module transforme en :
   monstres + modèles 3D, matériaux, pièges, mini-boss caché, boss (+ attaques signature + mécanique),
   équipement de boss, modèle de donjon (G.DUNGEONS) et architecture 3D (G.DungeonThemes).
   ===================================================================== */
(() => {
  'use strict';
  const G = window.G;
  const RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'Z'];
  // résistances / faiblesses par défaut selon l'élément du donjon
  const EL = {
    physique: { res: { physique: 0.8 }, weak: { foudre: 1.3 } },
    feu: { res: { feu: 0.5 }, weak: { glace: 1.4 } },
    glace: { res: { glace: 0.5 }, weak: { feu: 1.4 } },
    foudre: { res: { foudre: 0.5 }, weak: { glace: 1.3 } },
    poison: { res: { poison: 0.5 }, weak: { feu: 1.4 } },
    ombre: { res: { ombre: 0.5 }, weak: { sacre: 1.5 } },
    sacre: { res: { sacre: 0.5 }, weak: { ombre: 1.4 } },
  };
  // récompenses et équipement selon le rang
  const RW = {
    E: { gold: [20, 48], xp: 48, tier: 1, gu: ['materiau_commun'], rar: 'epique', rooms: [4, 5], horror: 0.3 },
    D: { gold: [64, 126], xp: 125, tier: 2, gu: ['materiau_commun'], rar: 'epique', rooms: [4, 6], horror: 0.45 },
    C: { gold: [115, 215], xp: 200, tier: 3, gu: ['materiau_rare'], rar: 'legendaire', rooms: [5, 6], horror: 0.55 },
    B: { gold: [170, 310], xp: 290, tier: 4, gu: ['materiau_rare'], rar: 'legendaire', rooms: [5, 7], horror: 0.6 },
    A: { gold: [225, 410], xp: 360, tier: 5, gu: ['materiau_forge_rare'], rar: 'legendaire', rooms: [6, 7], horror: 0.65 },
    S: { gold: [310, 570], xp: 470, tier: 5, gu: ['materiau_forge_rare'], rar: 'mythique', rooms: [6, 7], horror: 0.75 },
    Z: { gold: [500, 880], xp: 700, tier: 6, gu: ['eclat_neant'], rar: 'mythique', rooms: [6, 8], horror: 0.8 },
  };
  // effets d'équipement existants (même nom = même effet en jeu)
  const FX = {
    pulsation: ['Pulsation', 'Toutes les 4 s, un battement vous soigne de 1,5 % de vos PV max.'],
    baiser_ecarlate: ['Baiser écarlate', 'Vous vous soignez de 4 % des dégâts infligés.'],
    chaine_ardente: ['Chaîne ardente', 'Toutes les 4 s, vos coups déclenchent une explosion de feu autour de la cible.'],
    ficelles: ['Ficelles', '20 % de chance de restaurer 12 mana à chaque sort lancé.'],
    givre_roi: ['Règne du givre', '12 % de chance de ralentir l\'ennemi touché.'],
    grisou_pic: ['Coup de grisou', 'Chaque 5e coup fait exploser le grisou : onde physique autour de vous.'],
    isolation: ['Isolation', 'Dégâts subis −8 % ; −50 % contre la foudre.'],
    maree_montante: ['Marée montante', 'Chaque esquive réussie restaure 12 points de mana.'],
    os_eternels: ['Os éternels', 'Un coup mortel vous laisse à 1 PV et vous soigne (une fois par salle).'],
    rature: ['Rature', '15 % de chance de maudire l\'ennemi touché (4 s) : il subit plus de dégâts.'],
    regard_neant: ['Regard du néant', 'Toutes les 10 s, votre prochain coup inflige le double de dégâts.'],
    ronces: ['Ronces vivantes', 'Quand vous êtes touché, des ronces frappent l\'ennemi le plus proche (poison).'],
    sang_ecorche: ['Soif écorchée', 'Sous 50 % de PV, vos dégâts sont augmentés de 25 %.'],
  };
  const FALLBACK = { monsters: ['squelette', 'chauve_souris', 'slime'], elites: ['squelette_elite'], minibosses: [], boss: 'golem', rares: ['specimen_dore'], secretCreature: 'mimique', hiddenMiniboss: 'golem' };
  const AMB = (a) => ({ ambience: 'amb_' + a, music: 'mus_' + a });
  const phN = (...a) => (ph) => a[Math.min(a.length, ph.n) - 1];

  /* =================================================================== ARCHITECTURE */
  const TAU = Math.PI * 2, HPI = Math.PI / 2;
  // ---- gros accessoires : (ctx, x, z, K, P) — posent leurs obstacles ----
  const BIG = {
    crystal(ctx, x, z, K, P) { const n = 3 + Math.floor(ctx.rnd() * 3); for (let i = 0; i < n; i++) { const a = ctx.rnd() * TAU, r = i ? ctx.r(0.25, 0.7) : 0, h = i ? ctx.r(0.9, 1.8) : ctx.r(2, 2.8); ctx.glow(K.G_OCTA, K.jit(P.a, ctx.rnd, 0.12), [x + Math.cos(a) * r, h * 0.45, z + Math.sin(a) * r], [h * 0.2, h * 0.55, h * 0.2], [ctx.r(-0.35, 0.35), ctx.rnd() * 3, ctx.r(-0.35, 0.35)]); } ctx.add(K.G_DODE, P.rock, [x, 0.18, z], [0.85, 0.3, 0.85], null, false); ctx.obs(x, z, 0.7, 0.7); },
    tree(ctx, x, z, K, P) { const h = ctx.r(2.4, 3.4); ctx.add(K.G_CYL, K.jit(P.b, ctx.rnd, 0.1), [x, h / 2, z], [0.28, h, 0.28]); ctx.add(K.G_SPH, K.jit(P.a, ctx.rnd, 0.12), [x, h + 0.4, z], [1.4, 1.1, 1.4]); ctx.add(K.G_SPH, K.jit(P.a, ctx.rnd, 0.15), [x + 0.7, h - 0.1, z + 0.3], [0.9, 0.8, 0.9], null, false); ctx.obs(x, z, 0.4, 0.4); },
    deadtree(ctx, x, z, K, P) { const h = ctx.r(2.8, 4); ctx.add(K.G_CYL, K.jit(P.b, ctx.rnd, 0.1), [x, h / 2, z], [0.3, h, 0.3]); for (let i = 0; i < 3; i++) { const a = ctx.rnd() * TAU; ctx.add(K.G_CYL, P.b, [x + Math.cos(a) * 0.55, h * ctx.r(0.55, 0.9), z + Math.sin(a) * 0.55], [0.08, 1.5, 0.08], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], false); } ctx.obs(x, z, 0.4, 0.4); },
    mushroom(ctx, x, z, K, P) { const h = ctx.r(1.6, 2.8), r = ctx.r(1, 1.5); ctx.add(K.G_CYL, P.c, [x, h / 2, z], [0.28, h, 0.28]); ctx.add(K.G_HEMI, K.jit(P.a, ctx.rnd, 0.1), [x, h, z], [r, 0.7, r]); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + ctx.rnd(); ctx.glow(K.G_SPH_LO, P.accent, [x + Math.cos(a) * r * 0.6, h + 0.45, z + Math.sin(a) * r * 0.6], 0.12); } ctx.glow(K.G_DISC, P.accent, [x, 0.03, z], [r * 0.9, 1, r * 0.9]); ctx.obs(x, z, 0.4, 0.4); },
    column(ctx, x, z, K, P) { const h = ctx.rnd() < 0.35 ? ctx.r(1.2, 2) : 3.6; K.PROP.pillar(ctx, x, z, 0.5, h, K.jit(P.c, ctx.rnd, 0.06), P.b, K.G_CYL6); if (h < 3) K.PROP.rubble(ctx, x + 0.8, z + 0.4, 0.6, P.c, 4); },
    obelisk(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.c, [x, 0.2, z], [1.2, 0.4, 1.2]); ctx.add(K.G_CYL4, K.jit(P.c, ctx.rnd, 0.05), [x, 1.9, z], [0.45, 3.2, 0.45], [0, Math.PI / 4, 0]); ctx.add(K.G_CONE4, P.b, [x, 3.75, z], [0.48, 0.5, 0.48], [0, Math.PI / 4, 0], false); for (const y of [1.1, 1.9, 2.7]) ctx.glow(K.G_BOX, P.accent, [x, y, z + 0.33], [0.18, 0.18, 0.04]); ctx.obs(x, z, 0.6, 0.6); },
    statue(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.b, [x, 0.3, z], [1.1, 0.6, 1.1]); K.humanoid(ctx.B, P.c, { s: 1.15, y: 0.6 }); ctx.obs(x, z, 0.6, 0.6); },
    coral(ctx, x, z, K, P) { for (let i = 0; i < 5; i++) { const a = ctx.rnd() * TAU, l = ctx.r(1, 2.2), t = ctx.r(0.2, 0.7); const ex = x + Math.cos(a) * Math.sin(t) * l * 0.5, ez = z + Math.sin(a) * Math.sin(t) * l * 0.5; ctx.add(K.G_CYL, K.jit(P.a, ctx.rnd, 0.15), [ex, l * 0.45, ez], [0.12, l, 0.12], [Math.sin(a) * t, 0, -Math.cos(a) * t], false); ctx.glow(K.G_SPH_LO, P.accent, [x + Math.cos(a) * Math.sin(t) * l, l * 0.9, z + Math.sin(a) * Math.sin(t) * l], 0.16); } ctx.add(K.G_DODE, P.rock, [x, 0.2, z], [0.7, 0.35, 0.7], null, false); ctx.obs(x, z, 0.6, 0.6); },
    shelf(ctx, x, z, K, P) { const ry = ctx.rnd() < 0.5 ? 0 : HPI, along = ry === 0; ctx.add(K.G_BOX, P.b, [x, 1.3, z], along ? [2.2, 2.6, 0.6] : [0.6, 2.6, 2.2]); for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) { const o = -0.85 + k * 0.42; ctx.add(K.G_BOX, K.jit(k % 2 ? P.a : P.c, ctx.rnd, 0.2), along ? [x + o, 0.45 + r * 0.6, z + 0.32] : [x + 0.32, 0.45 + r * 0.6, z + o], along ? [0.32, 0.42, 0.08] : [0.08, 0.42, 0.32], null, false); } ctx.obs(x, z, along ? 1.1 : 0.32, along ? 0.32 : 1.1); },
    cage(ctx, x, z, K, P) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.add(K.G_CYL6, P.c, [x + Math.cos(a) * 0.75, 1.1, z + Math.sin(a) * 0.75], [0.04, 2.2, 0.04], null, false); } ctx.add(K.G_HEMI, P.c, [x, 2.2, z], [0.8, 0.5, 0.8], null, false); ctx.add(K.G_CYL, P.b, [x, 0.06, z], [0.85, 0.12, 0.85], null, false); if (ctx.rnd() < 0.6) K.PROP.skull(ctx.B, x, 0.1, z, 0.18, 0xd8d0c0, ctx.rnd() * 3); ctx.obs(x, z, 0.8, 0.8); },
    cauldron(ctx, x, z, K, P) { ctx.add(K.G_SPH, P.c, [x, 0.65, z], [0.9, 0.7, 0.9]); ctx.glow(K.G_DISC, P.accent, [x, 1.05, z], [0.72, 1, 0.72]); for (let i = 0; i < 3; i++) ctx.glow(K.G_SPH_LO, P.accent, [x + ctx.r(-0.4, 0.4), 1.15 + i * 0.25, z + ctx.r(-0.4, 0.4)], 0.09 + i * 0.03); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; ctx.add(K.G_CYL6, P.b, [x + Math.cos(a) * 0.6, 0.2, z + Math.sin(a) * 0.6], [0.08, 0.4, 0.08], null, false); } ctx.obs(x, z, 0.85, 0.85); },
    icespike(ctx, x, z, K, P) { for (let i = 0; i < 4; i++) { const a = ctx.rnd() * TAU, r = i ? ctx.r(0.3, 0.8) : 0, h = i ? ctx.r(1, 2) : ctx.r(2.4, 3.2); ctx.add(K.G_CONE, K.jit(P.a, ctx.rnd, 0.06), [x + Math.cos(a) * r, h / 2, z + Math.sin(a) * r], [0.35, h, 0.35], [ctx.r(-0.2, 0.2), 0, ctx.r(-0.2, 0.2)]); } ctx.glow(K.G_DISC, P.accent, [x, 0.03, z], [1.2, 1, 1.2]); ctx.obs(x, z, 0.7, 0.7); },
    cactus(ctx, x, z, K, P) { const h = ctx.r(2, 3); ctx.add(K.G_CYL, P.a, [x, h / 2, z], [0.32, h, 0.32]); ctx.add(K.G_SPH_LO, P.a, [x, h, z], 0.32, null, false); for (const s of [-1, 1]) { const y = ctx.r(0.9, h * 0.7); ctx.add(K.G_CYL, P.a, [x + s * 0.5, y, z], [0.18, 0.7, 0.18], [0, 0, s * HPI], false); ctx.add(K.G_CYL, P.a, [x + s * 0.8, y + 0.4, z], [0.17, 0.8, 0.17], null, false); } ctx.glow(K.G_SPH_LO, P.accent, [x, h + 0.35, z], 0.14); ctx.obs(x, z, 0.4, 0.4); },
    cog(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.b, [x, 0.5, z], [1.2, 1, 0.8]); const r = ctx.r(0.9, 1.3); ctx.add(K.torus(0.22), P.c, [x, 1 + r, z], [r, r, r * 1.2], null, true); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.add(K.G_BOX, P.c, [x + Math.cos(a) * r * 1.15, 1 + r + Math.sin(a) * r * 1.15, z], [0.22, 0.22, 0.3], [0, 0, a], false); } ctx.glow(K.G_SPH_LO, P.accent, [x, 1 + r, z], 0.25); ctx.obs(x, z, 0.7, 0.5); },
    totem(ctx, x, z, K, P) { const n = 3 + Math.floor(ctx.rnd() * 2); for (let i = 0; i < n; i++) { ctx.add(K.G_BOX, K.jit(i % 2 ? P.b : P.a, ctx.rnd, 0.12), [x, 0.4 + i * 0.75, z], [0.8 - i * 0.05, 0.7, 0.8 - i * 0.05], [0, ctx.r(-0.2, 0.2), 0]); for (const s of [-0.18, 0.18]) ctx.glow(K.G_BOX, P.accent, [x + s, 0.5 + i * 0.75, z + 0.42], [0.1, 0.08, 0.04]); } ctx.add(K.G_BOX, P.c, [x, 0.45 + n * 0.75, z], [1.6, 0.12, 0.3], null, false); ctx.obs(x, z, 0.45, 0.45); },
    brazier(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.c, [x, 0.55, z], [0.12, 1.1, 0.12]); ctx.add(K.G_CYL, P.c, [x, 1.15, z], [0.5, 0.25, 0.5]); ctx.glow(K.G_CONE, P.accent, [x, 1.55, z], [0.32, 0.65, 0.32]); ctx.glow(K.G_DISC, P.accent, [x, 0.03, z], [1.3, 1, 1.3]); ctx.obs(x, z, 0.4, 0.4); },
    tombs(ctx, x, z, K, P) { for (let i = 0; i < 3; i++) { const dx = (i - 1) * 0.85 + ctx.r(-0.1, 0.1), dz = ctx.r(-0.3, 0.3), h = ctx.r(0.8, 1.3); ctx.add(K.G_BOX, K.jit(P.c, ctx.rnd, 0.08), [x + dx, h / 2, z + dz], [0.6, h, 0.18], [ctx.r(-0.15, 0.15), ctx.r(-0.2, 0.2), ctx.r(-0.1, 0.1)]); ctx.add(K.G_CYL, P.c, [x + dx, h, z + dz], [0.3, 0.18, 0.3], [HPI, 0, 0], false); } ctx.obs(x, z, 1.3, 0.4); },
    ribs(ctx, x, z, K, P) { const ry = ctx.rnd() * TAU, c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.7; for (const sd of [-1, 1]) ctx.add(K.G_CYL6, P.a, [x + c * o + s * sd * 0.6, 1.1, z - s * o + c * sd * 0.6], [0.09, 2.4, 0.09], [sd * 0.35 * c, ry, sd * 0.35 * s], false); } ctx.add(K.G_CYL6, P.a, [x, 0.2, z], [0.12, 2.6, 0.12], [HPI, ry, 0], false); ctx.obs(x, z, 1.1, 1.1); },
    tentacle(ctx, x, z, K, P) { let px = x, pz = z, a = ctx.rnd() * TAU; for (let i = 0; i < 7; i++) { const r = 0.42 - i * 0.05; ctx.add(K.G_SPH_LO, K.jit(P.a, ctx.rnd, 0.08), [px, 0.3 + i * 0.45, pz], [r, r * 1.2, r], null, i < 3); a += ctx.r(-0.6, 0.6); px += Math.cos(a) * 0.18; pz += Math.sin(a) * 0.18; } ctx.glow(K.G_SPH_LO, P.accent, [px, 3.4, pz], 0.12); ctx.glow(K.G_DISC, P.accent, [x, 0.03, z], [0.9, 1, 0.9]); ctx.obs(x, z, 0.45, 0.45); },
    clock(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.b, [x, 1.4, z], [0.9, 2.8, 0.6]); ctx.add(K.G_CONE4, P.b, [x, 3.05, z], [0.7, 0.5, 0.5], [0, Math.PI / 4, 0], false); ctx.glow(K.G_CYL, P.accent, [x, 2.2, z + 0.31], [0.34, 0.03, 0.34], [HPI, 0, 0]); ctx.add(K.G_BOX, P.c, [x, 2.3, z + 0.34], [0.04, 0.26, 0.02], null, false); ctx.add(K.G_BOX, P.c, [x + 0.08, 2.2, z + 0.34], [0.18, 0.04, 0.02], null, false); ctx.add(K.G_CYL, P.c, [x, 1.1, z + 0.31], [0.12, 0.03, 0.12], [HPI, 0, 0], false); ctx.obs(x, z, 0.5, 0.35); },
    sarcophagus(ctx, x, z, K, P) { const along = ctx.rnd() < 0.5; ctx.add(K.G_BOX, P.c, [x, 0.4, z], along ? [2, 0.8, 0.9] : [0.9, 0.8, 2]); ctx.add(K.G_BOX, P.b, [x, 0.88, z], along ? [2.1, 0.16, 1] : [1, 0.16, 2.1], [0, ctx.r(-0.15, 0.15), 0]); ctx.glow(K.G_BOX, P.accent, [x, 0.98, z], along ? [0.9, 0.03, 0.12] : [0.12, 0.03, 0.9]); ctx.obs(x, z, along ? 1 : 0.45, along ? 0.45 : 1); },
    pipes(ctx, x, z, K, P) { for (let i = 0; i < 5; i++) { const h = 1.4 + Math.sin(i * 1.3) * 0.6 + i * 0.25; ctx.add(K.G_CYL, K.jit(P.c, ctx.rnd, 0.05), [x + (i - 2) * 0.32, h / 2, z], [0.14, h, 0.14]); ctx.add(K.G_CYL, P.b, [x + (i - 2) * 0.32, h * 0.82, z + 0.12], [0.08, 0.06, 0.08], [HPI, 0, 0], false); } ctx.add(K.G_BOX, P.b, [x, 0.3, z], [1.8, 0.6, 0.7]); ctx.obs(x, z, 0.9, 0.4); },
    altar(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.c, [x, 0.5, z], [1.6, 1, 0.9]); ctx.add(K.G_BOX, P.b, [x, 1.04, z], [1.8, 0.1, 1.05], null, false); K.PROP.candles(ctx, x - 0.55, z, 3, P.accent, 0xe8dcc0); ctx.glow(K.G_OCTA, P.accent, [x + 0.3, 1.4, z], [0.18, 0.3, 0.18]); ctx.obs(x, z, 0.85, 0.5); },
    stump(ctx, x, z, K, P) { const r = ctx.r(0.6, 0.9); ctx.add(K.G_CYL, P.b, [x, 0.35, z], [r, 0.7, r]); ctx.add(K.G_CYL, K.shade(P.b, 0.25), [x, 0.71, z], [r * 0.92, 0.02, r * 0.92], null, false); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + ctx.rnd(); ctx.add(K.G_CYL, P.b, [x + Math.cos(a) * r * 1.1, 0.12, z + Math.sin(a) * r * 1.1], [0.12, 0.8, 0.12], [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2], false); } ctx.obs(x, z, r, r); },
    hourglass(ctx, x, z, K, P) { ctx.add(K.G_CYL, P.b, [x, 0.1, z], [0.7, 0.2, 0.7]); ctx.add(K.G_CYL, P.b, [x, 2.5, z], [0.7, 0.2, 0.7], null, false); ctx.glow(K.G_CONE, P.a, [x, 0.75, z], [0.55, 1.1, 0.55], [Math.PI, 0, 0]); ctx.glow(K.G_CONE, P.a, [x, 1.85, z], [0.55, 1.1, 0.55]); ctx.add(K.G_CONE, P.accent, [x, 0.45, z], [0.35, 0.5, 0.35], null, false); for (const a of [0, 2.1, 4.2]) ctx.add(K.G_CYL6, P.c, [x + Math.cos(a) * 0.6, 1.3, z + Math.sin(a) * 0.6], [0.06, 2.4, 0.06], null, false); ctx.obs(x, z, 0.65, 0.65); },
    spire(ctx, x, z, K, P) { let y = 0; for (let i = 0; i < 4; i++) { const s = 0.9 - i * 0.18; ctx.add(K.G_DODE, K.jit(P.c, ctx.rnd, 0.1), [x + ctx.r(-0.1, 0.1), y + s * 0.7, z + ctx.r(-0.1, 0.1)], [s, s * 1.2, s], [ctx.rnd(), ctx.rnd() * 3, ctx.rnd()], i < 2); y += s * 1.2; } ctx.obs(x, z, 0.8, 0.8); },
    vent(ctx, x, z, K, P) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.add(K.G_DODE, K.jit(P.rock, ctx.rnd, 0.1), [x + Math.cos(a) * 0.85, 0.25, z + Math.sin(a) * 0.85], [0.4, 0.45, 0.4], [ctx.rnd(), ctx.rnd(), 0], false); } ctx.glow(K.G_DISC, P.accent, [x, 0.06, z], [0.75, 1, 0.75]); ctx.glow(K.G_CONE, P.accent, [x, 0.5, z], [0.25, 0.8, 0.25]); ctx.obs(x, z, 0.9, 0.9); },
    banner(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.c, [x, 1.6, z], [0.07, 3.2, 0.07]); ctx.add(K.G_BOX, P.a, [x + 0.45, 2.4, z], [0.8, 1.3, 0.04]); ctx.glow(K.G_OCTA, P.accent, [x + 0.45, 2.45, z + 0.05], [0.16, 0.22, 0.04]); ctx.add(K.G_SPH_LO, P.b, [x, 3.25, z], 0.12, null, false); ctx.obs(x, z, 0.25, 0.25); },
    idol(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.c, [x, 0.9, z], [1.3, 1.8, 1.1]); ctx.add(K.G_BOX, P.b, [x, 1.9, z], [1.5, 0.25, 1.25], null, false); for (const s of [-0.3, 0.3]) ctx.glow(K.G_BOX, P.accent, [x + s, 1.25, z + 0.56], [0.22, 0.12, 0.04]); ctx.add(K.G_BOX, K.shade(P.c, -0.3), [x, 0.6, z + 0.56], [0.6, 0.15, 0.04], null, false); ctx.obs(x, z, 0.7, 0.6); },
    monolith(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.c, [x, 0.15, z], [0.8, 0.3, 0.8]); ctx.glow(K.G_BOX, P.a, [x, 1.9, z], [0.7, 2, 0.7], [ctx.r(-0.2, 0.2), ctx.rnd() * 3, ctx.r(-0.2, 0.2)]); ctx.glow(K.ringG(0.85, 24), P.accent, [x, 0.32, z], [1, 1, 1]); ctx.obs(x, z, 0.7, 0.7); },
    chests(ctx, x, z, K, P) { K.PROP.crate(ctx, x, z, 0.4, ctx.rnd(), P.b); K.PROP.crate(ctx, x + 0.75, z + 0.25, 0.32, ctx.rnd(), P.b, false); for (let i = 0; i < 6; i++) ctx.glow(K.G_CYL, P.a, [x + ctx.r(-0.7, 1.1), 0.03 + i * 0.01, z + ctx.r(-0.6, 0.8)], [0.12, 0.03, 0.12]); },
    orb(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.c, [x, 0.55, z], [0.3, 1.1, 0.3]); ctx.add(K.G_CYL6, P.b, [x, 1.15, z], [0.45, 0.12, 0.45], null, false); ctx.glow(K.G_SPH, P.a, [x, 1.65, z], 0.42); ctx.glow(K.ringG(0.9, 24), P.accent, [x, 1.65, z], [0.75, 1, 0.75], [0.6, 0, 0.3]); ctx.obs(x, z, 0.4, 0.4); },
    flower(ctx, x, z, K, P) { const h = ctx.r(1.6, 2.6); ctx.add(K.G_CYL, P.b, [x, h / 2, z], [0.12, h, 0.12]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.add(K.G_SPH_LO, K.jit(P.a, ctx.rnd, 0.1), [x + Math.cos(a) * 0.5, h, z + Math.sin(a) * 0.5], [0.42, 0.12, 0.25], [0, -a, 0.3], false); } ctx.glow(K.G_SPH_LO, P.accent, [x, h + 0.05, z], 0.25); for (const s of [-1, 1]) ctx.add(K.G_SPH_LO, P.b, [x + s * 0.4, h * 0.4, z], [0.45, 0.06, 0.2], [0, 0, s * 0.4], false); ctx.obs(x, z, 0.3, 0.3); },
    hut(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.b, [x, 0.75, z], [1.6, 1.5, 1.4]); ctx.add(K.G_CONE4, P.c, [x, 1.9, z], [1.3, 0.9, 1.15], [0, Math.PI / 4, 0], false); ctx.glow(K.G_BOX, P.accent, [x, 0.8, z + 0.71], [0.35, 0.35, 0.03]); ctx.obs(x, z, 0.85, 0.75); },
    eggs(ctx, x, z, K, P) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ctx.add(K.G_CYL6, P.b, [x + Math.cos(a) * 0.9, 0.18, z + Math.sin(a) * 0.9], [0.08, 1.1, 0.08], [HPI, a, 0], false); } for (let i = 0; i < 3; i++) ctx.add(K.G_SPH, K.jit(P.a, ctx.rnd, 0.1), [x + ctx.r(-0.35, 0.35), 0.4, z + ctx.r(-0.35, 0.35)], [0.3, 0.42, 0.3], [ctx.r(-0.3, 0.3), 0, 0], false); ctx.glow(K.G_DISC, P.accent, [x, 0.04, z], [0.8, 1, 0.8]); ctx.obs(x, z, 0.9, 0.9); },
    anvil(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.b, [x, 0.3, z], [0.45, 0.6, 0.45]); ctx.add(K.G_BOX, P.c, [x, 0.75, z], [1.2, 0.3, 0.5]); ctx.add(K.G_CONE4, P.c, [x + 0.75, 0.78, z], [0.2, 0.4, 0.2], [0, 0, -HPI], false); ctx.glow(K.G_BOX, P.accent, [x - 0.1, 0.94, z], [0.5, 0.06, 0.2]); ctx.obs(x, z, 0.65, 0.4); },
    bell(ctx, x, z, K, P) { for (const s of [-0.9, 0.9]) ctx.add(K.G_BOX, P.b, [x + s, 1.4, z], [0.18, 2.8, 0.18]); ctx.add(K.G_BOX, P.b, [x, 2.8, z], [2.1, 0.2, 0.22], null, false); ctx.add(K.G_CONE, P.c, [x, 2.05, z], [0.55, 1, 0.55], null, false); ctx.glow(K.G_SPH_LO, P.accent, [x, 1.55, z], 0.12); ctx.obs(x, z, 1, 0.3); },
    doll(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.b, [x, 0.25, z], [0.9, 0.5, 0.9]); ctx.add(K.G_CONE, P.a, [x, 0.95, z], [0.35, 0.9, 0.35], null, false); ctx.add(K.G_SPH, 0xe8dcd0, [x, 1.6, z], 0.32, null, false); for (const s of [-0.1, 0.1]) ctx.add(K.G_SPH_LO, 0x101010, [x + s, 1.65, z + 0.28], 0.06, null, false); ctx.glow(K.G_SPH_LO, P.accent, [x, 1.95, z], 0.06); ctx.obs(x, z, 0.45, 0.45); },
    bed(ctx, x, z, K, P) { ctx.add(K.G_BOX, 0xd8d0c8, [x, 0.45, z], [1, 0.2, 2]); ctx.add(K.G_BOX, P.a, [x, 0.58, z + 0.3], [1.02, 0.1, 1.3], null, false); for (const s of [-1, 1]) { ctx.add(K.G_BOX, P.c, [x, 0.6, z + s * 1], [1.1, 1.2, 0.06]); } ctx.obs(x, z, 0.55, 1.05); },
    boulder(ctx, x, z, K, P) { K.PROP.rock(ctx, x, z, ctx.r(0.9, 1.4), P.c, true); K.PROP.rubble(ctx, x + 0.9, z + 0.3, 0.5, P.c, 3); },
    flask(ctx, x, z, K, P) { ctx.add(K.G_CYL, P.c, [x, 0.1, z], [0.65, 0.2, 0.65]); ctx.glow(K.G_SPH, P.a, [x, 0.95, z], [0.6, 0.7, 0.6]); ctx.add(K.G_CYL, P.c, [x, 1.75, z], [0.16, 0.6, 0.16], null, false); ctx.glow(K.G_SPH_LO, P.accent, [x + 0.2, 1.25, z], 0.1); ctx.obs(x, z, 0.6, 0.6); },
    rod(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.b, [x, 0.2, z], [0.5, 0.4, 0.5]); ctx.add(K.G_CYL6, P.c, [x, 2.2, z], [0.08, 4, 0.08]); for (const y of [1.2, 2.2, 3.2]) ctx.add(K.torus(0.25), P.c, [x, y, z], [0.3, 0.3, 0.3], [HPI, 0, 0], false); ctx.glow(K.G_OCTA, P.accent, [x, 4.35, z], [0.22, 0.35, 0.22]); ctx.obs(x, z, 0.4, 0.4); },
    tent(ctx, x, z, K, P) { ctx.add(K.G_CONE, P.a, [x, 1.1, z], [1.3, 2.2, 1.3]); ctx.add(K.G_CONE, P.b, [x, 1.45, z], [0.95, 0.15, 0.95], null, false); ctx.add(K.G_CYL6, P.c, [x, 2.4, z], [0.05, 0.6, 0.05], null, false); ctx.glow(K.G_BOX, P.accent, [x, 0.55, z + 1.0], [0.4, 0.7, 0.04], [-0.5, 0, 0]); ctx.obs(x, z, 1.1, 1.1); },
    spikes(ctx, x, z, K, P) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + ctx.rnd() * 0.3; ctx.add(K.G_CYL6, P.b, [x + Math.cos(a) * 0.6, 0.7, z + Math.sin(a) * 0.6], [0.08, 1.6, 0.08], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], false); } K.PROP.skull(ctx.B, x, 0.05, z, 0.22, 0xd8d0c0, ctx.rnd() * 3); ctx.obs(x, z, 0.6, 0.6); },
    sacks(ctx, x, z, K, P) { for (let i = 0; i < 4; i++) ctx.add(K.G_SPH, K.jit(P.a, ctx.rnd, 0.06), [x + (i % 2) * 0.6 - 0.3, 0.35 + Math.floor(i / 2) * 0.5, z + ctx.r(-0.15, 0.15)], [0.4, 0.35, 0.3], null, i < 2); ctx.glow(K.G_DISC, P.a, [x + 0.4, 0.03, z + 0.6], [0.5, 1, 0.4]); ctx.obs(x, z, 0.65, 0.4); },
    millstone(ctx, x, z, K, P) { ctx.add(K.G_CYL, P.c, [x, 0.3, z], [1.2, 0.6, 1.2]); ctx.add(K.G_CYL, K.shade(P.c, 0.1), [x, 0.85, z], [1, 0.4, 1], null, false); ctx.add(K.G_CYL6, P.b, [x, 1.4, z], [0.12, 1.4, 0.12], null, false); ctx.add(K.G_BOX, P.b, [x, 1.9, z], [2.6, 0.14, 0.14], null, false); ctx.glow(K.G_DISC, P.a, [x, 0.03, z], [1.6, 1, 1.6]); ctx.obs(x, z, 1.15, 1.15); },
    iceblock(ctx, x, z, K, P) { for (let i = 0; i < 3; i++) ctx.glow(K.G_BOX, K.jit(P.a, ctx.rnd, 0.05), [x + ctx.r(-0.5, 0.5), 0.45 + i * 0.6, z + ctx.r(-0.4, 0.4)], [ctx.r(0.7, 1.1), 0.6, ctx.r(0.7, 1)], [0, ctx.rnd() * 3, 0]); ctx.obs(x, z, 0.65, 0.65); },
    warrior(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.b, [x, 0.15, z], [1, 0.3, 1]); K.humanoid(ctx.B, P.a, { s: 1.05, y: 0.3 }); ctx.add(K.G_CYL6, P.c, [x + 0.45, 1.3, z + 0.1], [0.04, 2.4, 0.04], null, false); ctx.add(K.G_CONE4, P.c, [x + 0.45, 2.6, z + 0.1], [0.1, 0.3, 0.1], null, false); ctx.obs(x, z, 0.5, 0.5); },
    chains(ctx, x, z, K, P) { ctx.add(K.G_BOX, P.b, [x, 1.7, z], [0.3, 3.4, 0.3]); ctx.add(K.G_BOX, P.b, [x + 0.6, 3.3, z], [1.3, 0.2, 0.2], null, false); K.PROP.chain(ctx.B, x + 1.1, 3.2, 1.2, z, P.c, 1); ctx.glow(K.G_SPH_LO, P.accent, [x + 1.1, 1.1, z], 0.14); ctx.obs(x, z, 0.3, 0.3); },
    cloud(ctx, x, z, K, P) { for (let i = 0; i < 5; i++) ctx.add(K.G_SPH, K.jit(P.a, ctx.rnd, 0.04), [x + ctx.r(-0.8, 0.8), ctx.r(0.4, 0.9), z + ctx.r(-0.6, 0.6)], [ctx.r(0.5, 0.8), ctx.r(0.4, 0.6), ctx.r(0.5, 0.8)], null, false); ctx.glow(K.G_DISC, P.accent, [x, 0.03, z], [1.3, 1, 1.1]); ctx.obs(x, z, 0.9, 0.8); },
    floatrock(ctx, x, z, K, P) { const y = ctx.r(1.2, 2.2); ctx.add(K.G_DODE, K.jit(P.c, ctx.rnd, 0.1), [x, y, z], [0.9, 0.6, 0.9], [ctx.rnd(), ctx.rnd() * 3, 0]); ctx.add(K.G_CONE, P.c, [x, y - 0.8, z], [0.6, 1.0, 0.6], [Math.PI, 0, 0], false); ctx.glow(K.G_SPH_LO, P.accent, [x, y - 1.4, z], 0.12); ctx.glow(K.G_DISC, P.accent, [x, 0.03, z], [0.9, 1, 0.9]); ctx.obs(x, z, 0.6, 0.6); },
    root(ctx, x, z, K, P) { const ry = ctx.rnd() * TAU; for (let i = 0; i < 3; i++) { const o = (i - 1) * 0.5; ctx.add(K.G_CYL, K.jit(P.b, ctx.rnd, 0.1), [x + Math.cos(ry) * o, 0.5 + i * 0.15, z + Math.sin(ry) * o], [0.3 - i * 0.05, 3 - i * 0.4, 0.3 - i * 0.05], [HPI * 0.85, ry + i * 0.4, 0]); } ctx.glow(K.G_SPH_LO, P.accent, [x, 0.9, z], 0.15); ctx.obs(x, z, 0.9, 0.9); },
    goldpile(ctx, x, z, K, P) { ctx.add(K.G_CONE, P.a, [x, 0.45, z], [1.1, 0.9, 1.1]); ctx.add(K.G_CONE, K.shade(P.a, 0.1), [x + 0.8, 0.3, z + 0.3], [0.7, 0.6, 0.7], null, false); for (let i = 0; i < 3; i++) ctx.glow(K.G_OCTA, P.accent, [x + ctx.r(-0.6, 0.9), ctx.r(0.4, 0.8), z + ctx.r(-0.5, 0.6)], [0.12, 0.18, 0.12]); ctx.obs(x, z, 1, 1); },
    skullpile(ctx, x, z, K, P) { for (let i = 0; i < 7; i++) K.PROP.skull(ctx.B, x + ctx.r(-0.5, 0.5), Math.floor(i / 4) * 0.3, z + ctx.r(-0.5, 0.5), ctx.r(0.18, 0.26), K.jit(P.a, ctx.rnd, 0.05), ctx.rnd() * TAU); K.PROP.candles(ctx, x + 0.6, z + 0.5, 2, P.accent, 0xe8dcc0); ctx.obs(x, z, 0.6, 0.6); },
    lamp(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.c, [x, 1.3, z], [0.07, 2.6, 0.07]); ctx.add(K.G_BOX, P.c, [x, 2.7, z], [0.38, 0.42, 0.38], null, false); ctx.glow(K.G_BOX, P.accent, [x, 2.68, z], [0.28, 0.32, 0.28]); ctx.obs(x, z, 0.2, 0.2); },
  };
  // ---- petits accessoires (décor, sans obstacle) ----
  const SMALL = {
    rubble(ctx, x, z, K, P) { K.PROP.rubble(ctx, x, z, 0.6, P.c, 4); },
    bones(ctx, x, z, K, P) { K.PROP.bones(ctx, x, z, 0xd8d0b8); },
    skull(ctx, x, z, K, P) { K.PROP.skull(ctx.B, x, 0.02, z, 0.2, 0xd8d0b8, ctx.rnd() * TAU); },
    candles(ctx, x, z, K, P) { K.PROP.candles(ctx, x, z, 3, P.accent, 0xe8dcc0); },
    shards(ctx, x, z, K, P) { for (let i = 0; i < 3; i++) ctx.glow(K.G_OCTA, P.a, [x + ctx.r(-0.3, 0.3), 0.15, z + ctx.r(-0.3, 0.3)], [0.1, ctx.r(0.15, 0.35), 0.1], [ctx.r(-0.5, 0.5), 0, ctx.r(-0.5, 0.5)]); },
    shrooms(ctx, x, z, K, P) { for (let i = 0; i < 3; i++) { const dx = ctx.r(-0.3, 0.3), dz = ctx.r(-0.3, 0.3), h = ctx.r(0.15, 0.4); ctx.add(K.G_CYL, 0xd8d0c0, [x + dx, h / 2, z + dz], [0.04, h, 0.04], null, false); ctx.glow(K.G_HEMI, P.accent, [x + dx, h, z + dz], [0.13, 0.08, 0.13]); } },
    grass(ctx, x, z, K, P) { for (let i = 0; i < 5; i++) ctx.add(K.G_CONE, K.jit(P.a, ctx.rnd, 0.15), [x + ctx.r(-0.3, 0.3), 0.18, z + ctx.r(-0.3, 0.3)], [0.05, 0.4, 0.05], [ctx.r(-0.3, 0.3), 0, ctx.r(-0.3, 0.3)], false); },
    pebbles(ctx, x, z, K, P) { for (let i = 0; i < 4; i++) ctx.add(K.G_SPH_LO, K.jit(P.rock, ctx.rnd, 0.1), [x + ctx.r(-0.4, 0.4), 0.05, z + ctx.r(-0.4, 0.4)], [0.12, 0.07, 0.1], null, false); },
    leaves(ctx, x, z, K, P) { for (let i = 0; i < 4; i++) ctx.add(K.G_DISC, K.jit(P.a, ctx.rnd, 0.15), [x + ctx.r(-0.4, 0.4), 0.025 + i * 0.002, z + ctx.r(-0.4, 0.4)], [0.18, 1, 0.12], null, false); },
    books(ctx, x, z, K, P) { for (let i = 0; i < 3; i++) ctx.add(K.G_BOX, K.jit(i % 2 ? P.a : P.c, ctx.rnd, 0.2), [x, 0.05 + i * 0.09, z], [0.4, 0.08, 0.3], [0, ctx.r(-0.5, 0.5), 0], false); },
    coins(ctx, x, z, K, P) { for (let i = 0; i < 5; i++) ctx.glow(K.G_CYL, 0xffd060, [x + ctx.r(-0.3, 0.3), 0.02 + i * 0.012, z + ctx.r(-0.3, 0.3)], [0.09, 0.02, 0.09]); },
    bottles(ctx, x, z, K, P) { for (let i = 0; i < 3; i++) { const dx = ctx.r(-0.25, 0.25), dz = ctx.r(-0.25, 0.25); ctx.glow(K.G_CYL, K.jit(P.a, ctx.rnd, 0.2), [x + dx, 0.15, z + dz], [0.07, 0.3, 0.07]); ctx.add(K.G_CYL, P.c, [x + dx, 0.34, z + dz], [0.03, 0.1, 0.03], null, false); } },
    gears(ctx, x, z, K, P) { for (let i = 0; i < 2; i++) ctx.add(K.torus(0.3), P.c, [x + i * 0.35, 0.04, z + ctx.r(-0.2, 0.2)], [0.22, 0.22, 0.22], [HPI, 0, 0], false); },
    puddle(ctx, x, z, K, P) { ctx.glow(K.G_DISC, P.accent, [x, 0.025, z], [ctx.r(0.4, 0.8), 1, ctx.r(0.3, 0.6)]); },
    flowers(ctx, x, z, K, P) { for (let i = 0; i < 4; i++) { const dx = ctx.r(-0.35, 0.35), dz = ctx.r(-0.35, 0.35); ctx.add(K.G_CYL, P.b, [x + dx, 0.15, z + dz], [0.02, 0.3, 0.02], null, false); ctx.glow(K.G_SPH_LO, K.jit(P.a, ctx.rnd, 0.15), [x + dx, 0.32, z + dz], 0.07); } },
    snow(ctx, x, z, K, P) { ctx.add(K.G_HEMI, 0xe8f0f8, [x, 0, z], [ctx.r(0.4, 0.8), 0.25, ctx.r(0.3, 0.6)], null, false); },
    sand(ctx, x, z, K, P) { ctx.add(K.G_HEMI, K.shade(P.floorC || P.c, 0.15), [x, 0, z], [ctx.r(0.6, 1), 0.2, ctx.r(0.4, 0.7)], null, false); },
    toys(ctx, x, z, K, P) { ctx.add(K.G_BOX, K.jit(P.a, ctx.rnd, 0.3), [x, 0.12, z], 0.24, [0, ctx.rnd(), 0], false); ctx.add(K.G_SPH_LO, K.jit(P.c, ctx.rnd, 0.3), [x + 0.35, 0.1, z + 0.1], 0.1, null, false); },
    embers(ctx, x, z, K, P) { for (let i = 0; i < 4; i++) ctx.glow(K.G_DODE, P.accent, [x + ctx.r(-0.3, 0.3), 0.06, z + ctx.r(-0.3, 0.3)], 0.07); K.PROP.rubble(ctx, x, z, 0.4, 0x2a2420, 3); },
    feathers(ctx, x, z, K, P) { for (let i = 0; i < 3; i++) ctx.add(K.G_SPH_LO, K.jit(P.a, ctx.rnd, 0.1), [x + ctx.r(-0.3, 0.3), 0.02, z + ctx.r(-0.3, 0.3)], [0.2, 0.01, 0.05], [0, ctx.rnd() * 3, 0], false); },
    roots(ctx, x, z, K, P) { for (let i = 0; i < 2; i++) ctx.add(K.G_CYL, P.b, [x + ctx.r(-0.3, 0.3), 0.06, z + ctx.r(-0.3, 0.3)], [0.07, 1.2, 0.07], [HPI, ctx.rnd() * 3, 0], false); },
  };
  // ---- murs : (ctx, side, u0, u1, H, K, P, T) ----
  const deco = (ctx, side, u, len, H, K, P, T) => {
    if (side === 'S' || !T.deco || ctx.rnd() > (T.decoP || 0.3)) return;
    const q = K.wpos(ctx, side, u, 0.75), along = side === 'N' || side === 'S';
    if (T.deco === 'slit') ctx.glow(K.G_BOX, P.accent, [q[0], H * 0.55, q[1]], along ? [0.25, H * 0.35, 0.05] : [0.05, H * 0.35, 0.25]);
    else if (T.deco === 'banner') { ctx.add(K.G_BOX, P.a, [q[0], H * 0.6, q[1]], along ? [0.7, H * 0.5, 0.04] : [0.04, H * 0.5, 0.7], null, false); ctx.glow(K.G_OCTA, P.accent, [q[0], H * 0.62, q[1]], [0.14, 0.18, 0.14]); }
    else if (T.deco === 'torch') { ctx.add(K.G_CYL6, P.c, [q[0], H * 0.5, q[1]], [0.05, 0.5, 0.05], null, false); ctx.glow(K.G_CONE, P.accent, [q[0], H * 0.5 + 0.38, q[1]], [0.1, 0.28, 0.1]); }
    else if (T.deco === 'gem') ctx.glow(K.G_OCTA, P.accent, [q[0], H * 0.5, q[1]], [0.18, 0.3, 0.18]);
    else if (T.deco === 'pipe') ctx.add(K.G_CYL, P.c, [q[0], H * 0.75, q[1]], [0.16, len * 0.95, 0.16], along ? [0, 0, HPI] : [HPI, 0, 0], false);
    else if (T.deco === 'window') { ctx.glow(K.G_BOX, P.accent, [q[0], H * 0.6, q[1]], along ? [0.6, 0.9, 0.04] : [0.04, 0.9, 0.6]); ctx.add(K.G_BOX, P.c, [q[0], H * 0.6, q[1]], along ? [0.06, 0.95, 0.06] : [0.06, 0.95, 0.06], null, false); }
    else if (T.deco === 'chain') K.PROP.chain(ctx.B, q[0], H * 0.95, H * 0.4, q[1], P.c, 0.9);
  };
  const WALL = {
    brick(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.2, 2.2, (u, len) => { const hh = side === 'S' ? 0.6 : H, p = K.wpos(ctx, side, u, 0.3), along = side === 'N' || side === 'S'; ctx.add(K.G_BOX, K.jit(P.wall, ctx.rnd, 0.1), [p[0], hh / 2, p[1]], along ? [len, hh, 0.8] : [0.8, hh, len]); if (side !== 'S' && ctx.rnd() < 0.35) ctx.add(K.G_BOX, K.shade(P.wall, -0.18), [p[0], hh - 0.1, p[1]], along ? [len + 0.05, 0.2, 0.9] : [0.9, 0.2, len + 0.05], null, false); deco(ctx, side, u, len, H, K, P, T); }); },
    rock(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.2, 2.4, (u, len) => { const p = K.wpos(ctx, side, u, ctx.r(0, 0.4)); const hh = side === 'S' ? 0.7 : ctx.r(H * 0.8, H * 1.15); ctx.add(K.G_DODE, K.jit(P.wall, ctx.rnd, 0.12), [p[0], hh * 0.45, p[1]], [len * 0.62, hh * 0.6, 0.9], [ctx.rnd(), ctx.rnd() * 3, ctx.rnd()]); deco(ctx, side, u, len, H, K, P, T); }); },
    trunks(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.3, 2.3, (u, len) => { const p = K.wpos(ctx, side, u, ctx.r(-0.2, 0.5)); if (side === 'S') { ctx.add(K.G_SPH, K.jit(P.a, ctx.rnd, 0.15), [p[0], 0.35, p[1]], [len * 0.55, 0.5, 0.8]); return; } const h = ctx.r(H * 0.8, H * 1.2); ctx.add(K.G_CYL, K.jit(P.b, ctx.rnd, 0.12), [p[0], h / 2, p[1]], [ctx.r(0.35, 0.6), h, ctx.r(0.35, 0.6)]); ctx.add(K.G_SPH, K.jit(P.a, ctx.rnd, 0.15), [p[0], h, p[1]], [len * 0.7, 0.8, 1.1], null, false); deco(ctx, side, u, len, H, K, P, T); }); },
    crystal(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.2, 2.2, (u, len) => { const p = K.wpos(ctx, side, u, 0.3), along = side === 'N' || side === 'S', hh = side === 'S' ? 0.6 : H; ctx.add(K.G_DODE, K.jit(P.wall, ctx.rnd, 0.1), [p[0], hh * 0.45, p[1]], [len * 0.6, hh * 0.55, 0.85], [ctx.rnd(), ctx.rnd(), 0]); if (side !== 'S' && ctx.rnd() < 0.55) { const q = K.wpos(ctx, side, u + ctx.r(-0.3, 0.3), 0.75), h = ctx.r(0.8, 1.8); ctx.glow(K.G_OCTA, K.jit(P.a, ctx.rnd, 0.1), [q[0], h * 0.5, q[1]], [h * 0.18, h * 0.55, h * 0.18], [along ? 0.4 : 0, 0, along ? 0 : 0.4]); } }); },
    ice(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.1, 2, (u, len) => { const p = K.wpos(ctx, side, u, 0.3), along = side === 'N' || side === 'S', hh = side === 'S' ? 0.6 : H * ctx.r(0.85, 1.1); ctx.add(K.G_BOX, K.jit(P.wall, ctx.rnd, 0.05), [p[0], hh / 2, p[1]], along ? [len, hh, 0.8] : [0.8, hh, len]); if (side !== 'S') for (let i = 0; i < 2; i++) { const q = K.wpos(ctx, side, u + ctx.r(-0.4, 0.4), 0.7); ctx.add(K.G_CONE, K.jit(P.a, ctx.rnd, 0.05), [q[0], hh - 0.35, q[1]], [0.14, 0.7, 0.14], [Math.PI, 0, 0], false); } deco(ctx, side, u, len, H, K, P, T); }); },
    hedge(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.1, 2, (u, len) => { const p = K.wpos(ctx, side, u, 0.35), hh = side === 'S' ? 0.7 : H; ctx.add(K.G_SPH, K.jit(P.wall, ctx.rnd, 0.12), [p[0], hh * 0.5, p[1]], [len * 0.62, hh * 0.55, 0.85]); if (side !== 'S' && ctx.rnd() < 0.4) { const q = K.wpos(ctx, side, u, 0.9); ctx.glow(K.G_SPH_LO, P.accent, [q[0], ctx.r(0.6, hh * 0.8), q[1]], 0.1); } }); },
    shelf(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.2, 2, (u, len) => { const p = K.wpos(ctx, side, u, 0.3), along = side === 'N' || side === 'S', hh = side === 'S' ? 0.7 : H; ctx.add(K.G_BOX, K.jit(P.wall, ctx.rnd, 0.06), [p[0], hh / 2, p[1]], along ? [len, hh, 0.8] : [0.8, hh, len]); if (side !== 'S') for (let r = 0; r < 3; r++) { const q = K.wpos(ctx, side, u, 0.72); ctx.add(K.G_BOX, K.jit(r % 2 ? P.a : P.c, ctx.rnd, 0.25), [q[0], 0.5 + r * 0.75, q[1]], along ? [len * 0.85, 0.45, 0.06] : [0.06, 0.45, len * 0.85], null, false); } deco(ctx, side, u, len, H, K, P, T); }); },
    bone(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.2, 2.2, (u, len) => { const p = K.wpos(ctx, side, u, 0.3), along = side === 'N' || side === 'S', hh = side === 'S' ? 0.6 : H; ctx.add(K.G_BOX, K.jit(P.wall, ctx.rnd, 0.08), [p[0], hh / 2, p[1]], along ? [len, hh, 0.8] : [0.8, hh, len]); if (side !== 'S') for (let i = 0; i < 3; i++) { const q = K.wpos(ctx, side, u + ctx.r(-len * 0.35, len * 0.35), 0.72); K.PROP.skull(ctx.B, q[0], ctx.r(0.3, hh - 0.6), q[1], 0.16, P.a, side === 'N' ? 0 : side === 'E' ? -HPI : HPI); } deco(ctx, side, u, len, H, K, P, T); }); },
    metal(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.4, 2.2, (u, len) => { const p = K.wpos(ctx, side, u, 0.3), along = side === 'N' || side === 'S', hh = side === 'S' ? 0.6 : H; ctx.add(K.G_BOX, K.jit(P.wall, ctx.rnd, 0.05), [p[0], hh / 2, p[1]], along ? [len - 0.06, hh, 0.8] : [0.8, hh, len - 0.06]); if (side !== 'S') { const q = K.wpos(ctx, side, u, 0.72); for (const y of [0.4, hh - 0.4]) ctx.add(K.G_BOX, P.c, [q[0], y, q[1]], along ? [len * 0.9, 0.08, 0.06] : [0.06, 0.08, len * 0.9], null, false); } deco(ctx, side, u, len, H, K, P, T); }); },
    palisade(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 0.9, 1.4, (u, len) => { const n = Math.max(2, Math.round(len / 0.4)), hh = side === 'S' ? 0.8 : H * ctx.r(0.85, 1.05); for (let i = 0; i < n; i++) { const p = K.wpos(ctx, side, u - len / 2 + (i + 0.5) * len / n, 0.35); ctx.add(K.G_CYL6, K.jit(P.wall, ctx.rnd, 0.12), [p[0], hh / 2, p[1]], [0.2, hh, 0.2]); if (side !== 'S') ctx.add(K.G_CONE4, P.wall, [p[0], hh + 0.2, p[1]], [0.2, 0.4, 0.2], null, false); } deco(ctx, side, u, len, H, K, P, T); }); },
    glass(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.4, 2, (u, len) => { const p = K.wpos(ctx, side, u, 0.3), along = side === 'N' || side === 'S', hh = side === 'S' ? 0.6 : H; ctx.add(K.G_BOX, P.wall, [p[0], 0.3, p[1]], along ? [len, 0.6, 0.8] : [0.8, 0.6, len]); if (side === 'S') return; ctx.glow(K.G_BOX, P.a, [p[0], hh / 2 + 0.3, p[1]], along ? [len - 0.15, hh - 0.6, 0.06] : [0.06, hh - 0.6, len - 0.15]); for (const s of [-1, 1]) { const q = K.wpos(ctx, side, u + s * len / 2, 0.3); ctx.add(K.G_BOX, P.c, [q[0], hh / 2, q[1]], [0.14, hh, 0.14], null, false); } ctx.add(K.G_BOX, P.c, [p[0], hh, p[1]], along ? [len, 0.12, 0.2] : [0.2, 0.12, len], null, false); }); },
    colonnade(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.6, 2.4, (u, len) => { const p = K.wpos(ctx, side, u, 0.3), along = side === 'N' || side === 'S'; if (side === 'S') { ctx.add(K.G_BOX, P.wall, [p[0], 0.3, p[1]], along ? [len, 0.6, 0.8] : [0.8, 0.6, len]); return; } ctx.add(K.G_BOX, K.shade(P.wall, -0.25), [p[0], H / 2, p[1]], along ? [len, H, 0.4] : [0.4, H, len], null, false); const q = K.wpos(ctx, side, u, 0.75); ctx.add(K.G_CYL6, K.jit(P.c, ctx.rnd, 0.05), [q[0], H / 2, q[1]], [0.32, H, 0.32]); ctx.add(K.G_BOX, P.b, [q[0], H - 0.1, q[1]], [0.8, 0.2, 0.8], null, false); ctx.add(K.G_BOX, P.b, [p[0], H, p[1]], along ? [len, 0.25, 0.9] : [0.9, 0.25, len], null, false); deco(ctx, side, u, len, H, K, P, T); }); },
    coral(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.2, 2.2, (u, len) => { const p = K.wpos(ctx, side, u, ctx.r(0, 0.4)), hh = side === 'S' ? 0.6 : H; ctx.add(K.G_DODE, K.jit(P.wall, ctx.rnd, 0.12), [p[0], hh * 0.4, p[1]], [len * 0.6, hh * 0.5, 0.9], [ctx.rnd(), ctx.rnd(), 0]); if (side !== 'S') for (let i = 0; i < 2; i++) { const q = K.wpos(ctx, side, u + ctx.r(-0.5, 0.5), 0.75), l = ctx.r(0.8, 1.6); ctx.add(K.G_CYL, K.jit(P.a, ctx.rnd, 0.15), [q[0], hh * 0.8 + l * 0.3, q[1]], [0.1, l, 0.1], [ctx.r(-0.4, 0.4), 0, ctx.r(-0.4, 0.4)], false); ctx.glow(K.G_SPH_LO, P.accent, [q[0], hh * 0.8 + l * 0.75, q[1]], 0.1); } }); },
    cloud(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.4, 2.4, (u, len) => { const p = K.wpos(ctx, side, u, ctx.r(0, 0.5)), hh = side === 'S' ? 0.6 : H; ctx.add(K.G_SPH, K.jit(P.wall, ctx.rnd, 0.04), [p[0], hh * 0.45, p[1]], [len * 0.65, hh * 0.55, 1.0]); if (side !== 'S' && ctx.rnd() < 0.5) ctx.add(K.G_SPH, K.jit(P.wall, ctx.rnd, 0.04), [p[0], hh * 0.9, p[1]], [len * 0.45, hh * 0.35, 0.8], null, false); deco(ctx, side, u, len, H, K, P, T); }); },
    void(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1, 1.8, (u, len) => { const p = K.wpos(ctx, side, u, ctx.r(0, 0.6)), hh = side === 'S' ? 0.5 : H; for (let i = 0; i < (side === 'S' ? 1 : 3); i++) ctx.add(K.G_DODE, K.jit(P.wall, ctx.rnd, 0.1), [p[0] + ctx.r(-0.2, 0.2), 0.3 + i * hh * 0.35 + ctx.r(0, 0.3), p[1] + ctx.r(-0.2, 0.2)], [len * 0.45, 0.5, 0.7], [ctx.rnd(), ctx.rnd() * 3, ctx.rnd()], i === 0); if (side !== 'S' && ctx.rnd() < 0.4) ctx.glow(K.G_OCTA, P.accent, [p[0], hh * 0.7, p[1]], [0.12, 0.2, 0.12]); }); },
    roots(ctx, side, u0, u1, H, K, P, T) { K.runBlocks(ctx, u0, u1, 1.3, 2.4, (u, len) => { const p = K.wpos(ctx, side, u, ctx.r(0, 0.4)), along = side === 'N' || side === 'S', hh = side === 'S' ? 0.7 : H; ctx.add(K.G_DODE, K.jit(P.wall, ctx.rnd, 0.1), [p[0], hh * 0.4, p[1]], [len * 0.6, hh * 0.5, 0.85], [ctx.rnd(), ctx.rnd(), 0]); if (side !== 'S') { const q = K.wpos(ctx, side, u, 0.8); ctx.add(K.G_CYL, K.jit(P.b, ctx.rnd, 0.1), [q[0], hh * 0.55, q[1]], [ctx.r(0.2, 0.35), hh * 1.2, ctx.r(0.2, 0.35)], along ? [0, 0, ctx.r(-0.5, 0.5)] : [ctx.r(-0.5, 0.5), 0, 0], false); } deco(ctx, side, u, len, H, K, P, T); }); },
  };
  // ---- lumières (3 max par salle) ----
  const LIGHT = {
    brazier(ctx, x, z, K, P) { BIG.brazier(ctx, x, z, K, P); return K.addLight(ctx, x, 1.8, z, P.light, 1.6, 10, { flicker: 0.4, speed: 7 }); },
    lantern(ctx, x, z, K, P) { BIG.lamp(ctx, x, z, K, P); return K.addLight(ctx, x, 2.7, z, P.light, 1.5, 9, { flicker: 0.25, speed: 4 }); },
    crystal(ctx, x, z, K, P) { ctx.glow(K.G_OCTA, P.accent, [x, 0.9, z], [0.3, 0.9, 0.3]); ctx.add(K.G_DODE, P.rock, [x, 0.15, z], [0.5, 0.25, 0.5], null, false); ctx.obs(x, z, 0.35, 0.35); return K.addLight(ctx, x, 1.6, z, P.light, 1.5, 9, { flicker: 0.1, speed: 2 }); },
    orb(ctx, x, z, K, P) { ctx.glow(K.G_SPH, P.accent, [x, 2.6, z], 0.3); ctx.glow(K.ringG(0.85, 20), P.accent, [x, 2.6, z], [0.55, 1, 0.55], [0.5, 0, 0.4]); return K.addLight(ctx, x, 2.6, z, P.light, 1.5, 10, { flicker: 0.15, speed: 2 }); },
    candles(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.c, [x, 0.7, z], [0.06, 1.4, 0.06]); ctx.add(K.G_CYL, P.c, [x, 1.4, z], [0.35, 0.05, 0.35], null, false); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ctx.add(K.G_CYL, 0xe8dcc0, [x + Math.cos(a) * 0.28, 1.55, z + Math.sin(a) * 0.28], [0.04, 0.25, 0.04], null, false); ctx.glow(K.G_CONE, P.accent, [x + Math.cos(a) * 0.28, 1.75, z + Math.sin(a) * 0.28], [0.04, 0.12, 0.04]); } ctx.obs(x, z, 0.25, 0.25); return K.addLight(ctx, x, 1.8, z, P.light, 1.4, 9, { flicker: 0.35, speed: 6 }); },
    torch(ctx, x, z, K, P) { ctx.add(K.G_CYL6, P.b, [x, 0.9, z], [0.07, 1.8, 0.07]); ctx.glow(K.G_CONE, P.accent, [x, 2.0, z], [0.18, 0.5, 0.18]); ctx.obs(x, z, 0.2, 0.2); return K.addLight(ctx, x, 2.1, z, P.light, 1.6, 10, { flicker: 0.5, speed: 8 }); },
    mushroom(ctx, x, z, K, P) { ctx.add(K.G_CYL, 0xd8d0c0, [x, 0.6, z], [0.12, 1.2, 0.12]); ctx.glow(K.G_HEMI, P.accent, [x, 1.2, z], [0.55, 0.35, 0.55]); ctx.obs(x, z, 0.3, 0.3); return K.addLight(ctx, x, 1.5, z, P.light, 1.5, 9, { flicker: 0.1, speed: 1.5 }); },
    rod(ctx, x, z, K, P) { BIG.rod(ctx, x, z, K, P); return K.addLight(ctx, x, 4.2, z, P.light, 1.7, 11, { flicker: 0.6, speed: 12 }); },
  };
  // ---- élément central (salle « anneau ») et décor du boss ----
  const FEAT = {
    pool(ctx, x, z, K, P) { ctx.glow(K.G_DISC, P.accent, [x, 0.03, z], [2.4, 1, 2.2]); ctx.glow(K.ringG(0.9, 28), P.a, [x, 0.04, z], [2.5, 1, 2.3]); },
    rune(ctx, x, z, K, P) { ctx.glow(K.ringG(0.92, 36), P.accent, [x, 0.04, z], [2.6, 1, 2.6]); ctx.glow(K.ringG(0.85, 6), P.accent, [x, 0.045, z], [1.8, 1, 1.8]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.glow(K.G_OCTA, P.accent, [x + Math.cos(a) * 2.2, 0.15, z + Math.sin(a) * 2.2], [0.12, 0.08, 0.12]); } },
    altar(ctx, x, z, K, P) { BIG.altar(ctx, x, z, K, P); ctx.glow(K.ringG(0.9, 28), P.accent, [x, 0.04, z], [2.2, 1, 2.2]); },
    big(ctx, x, z, K, P, T) { const fn = BIG[T.big[0]]; if (fn) fn(ctx, x, z, K, P); ctx.glow(K.ringG(0.9, 28), P.accent, [x, 0.04, z], [2.4, 1, 2.4]); },
    firepit(ctx, x, z, K, P) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.add(K.G_DODE, P.rock, [x + Math.cos(a) * 1.1, 0.2, z + Math.sin(a) * 1.1], 0.3, null, false); } ctx.glow(K.G_CONE, P.accent, [x, 0.6, z], [0.6, 1.2, 0.6]); ctx.glow(K.G_DISC, P.accent, [x, 0.03, z], [1.8, 1, 1.8]); ctx.obs(x, z, 1, 1); },
  };
  const LAY = {
    channel(ctx, t) { const K = t.K, P = t.P, w = t.T.chanW || 2.4; ctx.glow(K.G_FLAT, P.chan != null ? P.chan : P.accent, [0, 0.03, 0.5], [w, 1, 24], null); ctx.add(K.G_BOX, K.shade(P.wall, -0.2), [-w / 2 - 0.15, 0.08, 0.5], [0.3, 0.16, 24], null, false); ctx.add(K.G_BOX, K.shade(P.wall, -0.2), [w / 2 + 0.15, 0.08, 0.5], [0.3, 0.16, 24], null, false); for (const z of [-7, 0, 7]) { ctx.add(K.G_BOX, P.b, [0, 0.12, z], [w + 0.8, 0.12, 1.4], null, false); for (const s of [-0.6, 0.6]) ctx.add(K.G_BOX, K.shade(P.b, -0.2), [0, 0.16, z + s], [w + 0.8, 0.05, 0.06], null, false); } for (const [x, z] of [[-8, -7], [8, -7], [-8, 1], [8, 1], [-9, 8], [9, 8]]) if (ctx.free(x, z, 1.2, { allowCenter: true })) t.big(ctx, x, z); },
    pillars(ctx, t) { for (const x of [-6, 6]) for (const z of [-7, -0.5, 6]) if (ctx.free(x, z, 1.1, { allowCenter: true })) t.big(ctx, x, z); },
    islands(ctx, t) { const K = t.K; [[-7.5, -6], [7, -4], [-2, 7]].forEach(([x, z], i) => { ctx.glow(K.G_DISC, t.P.pool != null ? t.P.pool : t.P.accent, [x + 2.6, 0.025, z + 1.2], [1.6 + i * 0.3, 1, 1.2 + i * 0.2], null); if (ctx.free(x, z, 1.2, { allowCenter: true })) t.big(ctx, x, z); for (let k = 0; k < 3; k++) { const a = ctx.rnd() * TAU, r = ctx.r(1.6, 2.4), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (ctx.free(px, pz, 0.5, { allowCenter: true })) t.small(ctx, px, pz); } }); },
    ring(ctx, t) { const n = 6, R = 7.5; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3, x = Math.cos(a) * R, z = Math.sin(a) * R - 0.5; if (ctx.free(x, z, 1, { allowCenter: true })) t.big(ctx, x, z); } t.feature(ctx, 0, -0.5); },
    scatter(ctx, t) { for (let i = 0; i < 7; i++) { const x = ctx.r(-11, 11), z = ctx.r(-10, 9); if (ctx.free(x, z, 1.3)) t.big(ctx, x, z); } for (let i = 0; i < 12; i++) { const x = ctx.r(-12, 12), z = ctx.r(-11, 10); if (ctx.free(x, z, 0.5)) t.small(ctx, x, z); } },
    grid(ctx, t) { for (const x of [-8, 0, 8]) for (const z of [-7, 6]) if (ctx.free(x, z, 1.1, { allowCenter: true })) t.big(ctx, x, z); for (const [x, z] of [[-4, -0.5], [4, -0.5]]) if (ctx.free(x, z, 0.6, { allowCenter: true })) t.small(ctx, x, z); },
    aisle(ctx, t) { for (let z = -8; z <= 7; z += 3.75) for (const x of [-5.5, 5.5]) if (ctx.free(x, z, 1, { allowCenter: true })) t.big(ctx, x, z); },
  };
  const paintFloor = (g, w, h, rnd, K, P, recipe) => {
    g.fillStyle = K.css(P.floor); g.fillRect(0, 0, w, h);
    (recipe || []).forEach((r) => {
      const [fn, ...a] = r;
      try {
        if (fn === 'tiles') K.P2.tiles(g, w, h, a[0], a[1], a[2], a[3], rnd, a[4] || 0.1);
        else if (fn === 'flags') K.P2.flags(g, w, h, rnd, a[0], a[1], a[2], a[3] || 0.1);
        else if (fn === 'planks') K.P2.planks(g, w, h, rnd, a[0], a[1], a[2]);
        else if (fn === 'blobs') K.P2.blobs(g, w, h, rnd, a[0], a[1], a[2], a[3], a[4]);
        else if (fn === 'noise') K.P2.noise(g, w, h, rnd, a[0], a[1], a[2], a[3], a[4]);
        else if (fn === 'cracks') K.P2.cracks(g, w, h, rnd, a[0], a[1], a[2], a[3]);
        else if (fn === 'vignette') K.P2.vignette(g, w, h, a[0]);
      } catch (e) { /* ignore */ }
    });
    // lisibilité : un sol trop clair est assombri (luminance moyenne visée ≈ 0,27), sinon la salle paraît « délavée »
    try {
      const d = g.getImageData(0, 0, w, h).data; let sum = 0, n = 0;
      for (let i = 0; i < d.length; i += 4 * 97) { sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
      const L = n ? sum / n / 255 : 0, target = P.floorLum || 0.23;
      if (L > target) { g.fillStyle = 'rgba(0,0,0,' + Math.min(0.62, 1 - target / L).toFixed(3) + ')'; g.fillRect(0, 0, w, h); }
    } catch (e) { /* ignore */ }
  };
  const lum = (c) => (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255;
  function defineTheme(id, name, T) {
    if (!(G.DungeonThemes && G.DungeonThemes.define)) return;
    G.DungeonThemes.define(id, (K) => {
      const P0 = T.P;
      const P0w = lum(P0.wall) > 0.5 ? K.shade(P0.wall, -0.3) : P0.wall;   // murs très clairs (nuages, glace) un peu assombris
      const P = Object.assign({ rock: K.shade(P0.wall, -0.1), light: P0.accent, outer: K.shade(P0.floor, -0.6), doorFrame: K.shade(P0.wall, -0.1), doorWood: K.shade(P0.b, -0.1), doorBand: P0.c, doorKey: P0.accent, doorOpen: K.shade(P0.accent, 0.2), secret: K.shade(P0.accent, 0.3), floorC: P0.floor }, P0, { wall: P0w, lightK: P0.lightK || 0.75 });
      const pick = (list, ctx) => list[Math.floor(ctx.rnd() * list.length)];
      const t = {
        K, P, T,
        big(ctx, x, z) { const f = BIG[pick(T.big, ctx)]; if (f) f(ctx, x, z, K, P); },
        small(ctx, x, z) { const f = SMALL[pick(T.small, ctx)]; if (f) f(ctx, x, z, K, P); },
        feature(ctx, x, z) { (FEAT[T.feat] || FEAT.rune)(ctx, x, z, K, P, T); },
      };
      const layout = {};
      T.lay.forEach((nm, i) => { const gen = LAY[T.gen[i]] || LAY.scatter; layout[nm] = (ctx) => gen(ctx, t); });
      const wallFn = WALL[T.wall] || WALL.brick, lightFn = LIGHT[T.light] || LIGHT.brazier;
      const am = AMB(T.amb || 'mine');
      return {
        theme: K.TH(name, T.bg, T.fog || [14, 42], T.sky, T.ground, T.sun, Math.min(0.13, T.hI != null ? T.hI : 0.13), Math.min(0.11, T.sI != null ? T.sI : 0.11), Math.max(0.62, T.dark != null ? T.dark : 0.7), am.ambience, am.music, P),
        palette: P, layouts: T.lay.slice(), wallH: T.wallH || 3.2, southH: 1.0, doorStyle: T.door || 'dalle', pulse: T.pulse || { amp: 0.25, speed: 1 },
        floor(g, w, h, rnd) { paintFloor(g, w, h, rnd, K, P, T.floor); },
        walls(ctx, side, u0, u1, H) { wallFn(ctx, side, u0, u1, H, K, P, T); },
        layout,
        boss(ctx) {
          for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5, x = Math.cos(a) * 10.4, z = Math.sin(a) * 9.4 - 0.5; if (ctx.free(x, z, 1.2, { allowCenter: true })) t.big(ctx, x, z); }
          ctx.glow(K.ringG(0.93, 40), P.accent, [0, 0.04, -0.5], [6.6, 1, 6.6]);
          ctx.glow(K.ringG(0.9, T.bossSides || 8), P.accent, [0, 0.045, -0.5], [4.2, 1, 4.2]);
          for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.glow(K.G_DISC, P.a, [Math.cos(a) * 5.4, 0.035, Math.sin(a) * 5.4 - 0.5], [0.7, 1, 0.7]); }
          ctx.mech.lightSpots = [[-8, -8], [8, -8], [0, 7]];
        },
        decor(ctx) {
          if (ctx.layout !== 'secret' && ctx.layout !== 'boss') for (let i = 0; i < 8; i++) { const x = ctx.r(-12, 12), z = ctx.r(-11, 10); if (ctx.free(x, z, 0.4)) t.small(ctx, x, z); }
          (T.parts || []).forEach((p) => K.particles(ctx, p[0], p[1], p[2], p[3], p[4] || {}));
        },
        lights(ctx) { const L = ctx.mech.lightSpots || [[-8, -7], [8, -7], [0, 6]]; L.slice(0, 3).forEach((p) => lightFn(ctx, p[0], p[1], K, P)); },
        secretDecor(ctx) { t.small(ctx, -5, -8); t.small(ctx, 5, -8); ctx.mech.lightSpots = [[0, -3]]; },
      };
    }, T.descr || name);
  }

  /* =================================================================== DONNÉES */
  const ready = () => !!(G.Monsters && G.Monsters.define && G.BossInfo && G.BossInfo.define && G.DUNGEONS);
  const all = [];
  function dungeon(S) {
    if (!ready()) { console.warn('[content-plus2] modules de base absents'); return; }
    const D = S.id, R = S.r, rw = RW[R], el = S.el, elD = EL[el] || EL.physique, px = S.px;
    const BI = G.BossInfo, M = G.Monsters.define, MM = G.MonsterModels, BM = G.BossModels;
    const TD = (G.Events && G.Events.trapDefs) || {}, TN = (G.DungeonsMeta && G.DungeonsMeta.traps) || {};
    const mid = (s) => px + '_' + s;
    const model = (id, md) => { if (MM && MM.define && md) { try { MM.define(id, md[0], md[1]); } catch (e) { console.warn('[content-plus2] modèle ' + id, e); } } };
    const mon = (row, cat) => {
      const [sfx, name, ai, role, icon, fam, md, ex, desc] = row; const id = mid(sfx);
      const o = Object.assign({ fam, icon, el, res: Object.assign({}, elD.res), weak: Object.assign({}, elD.weak), desc }, ex || {});
      if (cat) o.cat = cat;
      try { M(id, name, R, D, ai, role, o); } catch (e) { console.warn('[content-plus2] monstre ' + id, e); }
      model(id, md); return id;
    };
    const ids = (S.m || []).map((r) => mon(r));
    const elite = S.elite ? mon(S.elite, 'elite') : null;
    const danger = S.danger ? mon(S.danger, 'dangereux') : null;
    let rare = null, secret = null;
    if (S.rare) { const [sfx, name, icon, md, desc] = S.rare; rare = mid(sfx); try { M(rare, name, R, D, 'fleeing', 'loot', { cat: 'rare', fam: 'bete', icon, x: { escapeTime: 13 }, desc }); } catch (e) { /* ignore */ } model(rare, md); }
    if (S.secret) { const [sfx, name, icon, md, lines, desc, fight] = S.secret; secret = mid(sfx); try { M(secret, name, R, D, 'secret', 'passive', { cat: 'secret', fam: 'spectre', icon, el, x: { secretMode: 'talk', fightAi: fight || 'kiter', lines }, stat: { projectile: 'orb', range: 9 }, desc }); } catch (e) { /* ignore */ } model(secret, md); }
    // matériaux
    const mats = (S.mats || []).map((m, i) => { try { BI.addMaterial(m[0], [m[1], m[2], i === 0 ? 'rare' : 'epique', m[3]]); } catch (e) { /* ignore */ } return m[0]; });
    // pièges
    const traps = (S.traps || []).map((t) => { TN[t[0]] = { id: t[0], name: t[1], desc: t[2] }; TD[t[0]] = t[3]; return t[0]; });
    // attaques signature du boss
    const F = G.BossAttacks && G.BossAttacks.factories;
    const sig = (list) => (list || []).forEach(([aid, kind, o]) => {
      if (!F || !F[kind] || (G.BossAttacks.has && G.BossAttacks.has(aid))) return;
      const oo = Object.assign({}, o); if (Array.isArray(oo.n)) oo.n = phN(...oo.n); if (Array.isArray(oo.walls)) oo.walls = phN(...oo.walls);
      try { F[kind](aid, oo); } catch (e) { console.warn('[content-plus2] attaque ' + aid, e); }
    });
    // mini-boss caché
    let miniId = null;
    if (S.mini) {
      const b = S.mini; miniId = b.id; sig(b.sig);
      try { BI.define('mini', b.id, { name: b.name, title: b.title, rank: R, icon: b.icon, color: b.col, element: el, resist: Object.assign({}, elD.res), weak: Object.assign({}, elD.weak), summon: b.sum ? mid(b.sum) : ids[0], lore: b.lore, lines: { intro: b.lines[0], phase2: b.lines[1], death: b.lines[2] }, mech: b.mech, strategy: b.strat, atk: b.atk, mechOpts: b.mo || {}, rewards: [[mats[0], 0.5, [1, 2]]] }); } catch (e) { console.warn('[content-plus2] mini ' + b.id, e); }
      if (BM && BM.define && b.model) try { BM.define(b.id, () => BM[b.model[0]](b.model[1])); } catch (e) { console.warn('[content-plus2] modèle mini ' + b.id, e); }
    }
    // boss final
    let bossId = null;
    if (S.boss) {
      const b = S.boss; bossId = b.id; sig(b.sig);
      const ln = { intro: b.lines[0], phase2: b.lines[1], phase3: b.lines[2], death: b.lines[3] };
      const g = S.gear; const fx = FX[g.fx] || FX.pulsation;
      try {
        BI.define('fin', b.id, { name: b.name, title: b.title, rank: R, icon: b.icon, color: b.col, element: el, speed: b.sp, resist: Object.assign({}, elD.res, b.res || {}), weak: Object.assign({}, elD.weak, b.weak || {}), summon: b.sum ? mid(b.sum) : ids[0],
          lore: b.lore, lines: ln, mech: b.mech, strategy: b.strat,
          phases: BI.ph3([[1, b.ph[0], 1], [0.66, b.ph[1], 1.12], [0.33, b.ph[2], 1.28, 1.1, 0.85]], { phase2: ln.phase2, phase3: ln.phase3 }, b.title),
          mechOpts: b.mo || {},
          rewards: [[mats[0], 0.8, [1, 3]], [mats[1], 0.3, [1, 1]]],
          gear: { id: g.id, slot: g.slot, name: g.name, icon: g.icon, classes: g.classes || null, rankReq: R, rarity: g.rar || rw.rar, shares: g.shares, effect: { id: g.fx, name: fx[0], desc: fx[1] } } });
      } catch (e) { console.warn('[content-plus2] boss ' + b.id, e); }
      if (BM && BM.define && b.model) try { BM.define(b.id, () => BM[b.model[0]](b.model[1])); } catch (e) { console.warn('[content-plus2] modèle boss ' + b.id, e); }
    }
    // modèle de donjon
    const am = AMB(S.th.amb || 'mine');
    G.DUNGEONS[D] = { id: D, name: S.name, icon: S.icon, rank: R, type: S.type || 'classique', theme: D, tint: null, element: el, ambience: am.ambience, music: am.music,
      desc: S.desc, lore: S.lore, ambiance: S.amb,
      monsters: ids, elites: elite ? [elite] : [], rares: rare ? [rare] : [], secretCreature: secret, minibosses: [], hiddenMiniboss: miniId, boss: bossId,
      fallback: FALLBACK, rooms: { min: (S.rooms || rw.rooms)[0], max: (S.rooms || rw.rooms)[1] }, mechanics: S.mech || [], traps,
      secrets: { kinds: S.sk || ['mur', 'levier'], hint: S.hint, puzzle: null },
      events: (S.ev || []).map((e) => ({ id: e[0], name: e[1], icon: e[2], kind: e[3], desc: e[4] })),
      horror: { level: S.horror != null ? S.horror : rw.horror, statue: S.statue || 'masque' },
      rewards: { gold: rw.gold.slice(), xp: rw.xp, lootTier: rw.tier, guaranteed: rw.gu.slice(), exclusive: mats.slice(), secret: [mats[1]], bossGear: [S.gear.id] } };
    // architecture
    try { defineTheme(D, S.name.replace(/^(Les?|La|L')\s*/, ''), S.th); } catch (e) { console.warn('[content-plus2] thème ' + D, e); }
    all.push(D);
  }
  function finish() {
    try { G.BossInfo.registerItems(); } catch (e) { console.warn('[content-plus2] objets', e); }
    try { if (G.BossAttacks && G.BossAttacks.ensureMechs) G.BossAttacks.ensureMechs(); } catch (e) { console.warn('[content-plus2] mécaniques', e); }
    G.NewDungeons = Array.from(new Set((G.NewDungeons || []).concat(all)));
  }
  G.CP2 = { dungeon, finish, list: all, BIG, SMALL, WALL, LIGHT };
})();
