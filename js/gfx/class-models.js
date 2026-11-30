window.G = window.G || {};
/* =====================================================================
   Donjon Arena 3D v3 « Éveil » — js/gfx/class-models.js   (rôle 12)
   Modèles 3D toon des nouvelles classes + des serviteurs d'ombre.

   Héros  : G.GFX.registerModel('hero', id, build)  → Assassin, Archer, Paladin,
            Elementaliste, Necromancien  (chibi, mêmes proportions que makeHero :
            squelette legL/legR/body/head/armL/armR/wristL/wristR, regard +Z,
            pieds en y = 0, hauteur ≈ 1,95–2,2).
            userData : { kind:'hero', rig, parts, rest, blade, armL, armR, legL, legR,
                         head, body, mats, height, radius:0.5, classId, glow, auras,
                         weaponLevels, sovereign? (Nécromancien : groupe masqué, affiché
                         pendant l'ultime) }
   Minions: G.GFX.registerModel('minion', id, build({rank, rarity, tint, scale}))
            ombre_guerrier, ombre_archer, ombre_mage, ombre_colosse, ombre_chevalier,
            ombre_bete, ombre_faucheur (rare), ombre_titan (légendaire), ombre (générique).
            Silhouettes violet/noir, yeux lumineux à la couleur du rang (E→S), variante
            plus imposante selon le rang (taille, épaulières, cornes, anneau runique,
            couronne de flammes, aura).
   Animation : G.GFX.animateCharacter (userData.kind/rig/parts/rest renseignés).
   Technique : pièces fusionnées par os (peu de draw calls), contours toon fusionnés,
               matériaux par instance (le flash de dégâts ne déteint pas sur les autres).
   ===================================================================== */
(() => {
  'use strict';
  const T = window.THREE;
  const G = window.G;
  if (!T || !G.GFX || typeof G.GFX.registerModel !== 'function') {
    if (typeof console !== 'undefined') console.warn('[class-models] THREE ou G.GFX.registerModel introuvable : modèles non enregistrés');
    return;
  }

  const PI = Math.PI, HPI = PI / 2, TAU = PI * 2;
  const nowSec = () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) / 1000;

  // ------------------------------------------------------------------
  // Couleurs
  // ------------------------------------------------------------------
  const _ca = new T.Color(), _cb = new T.Color();
  function shade(hex, f) {
    _ca.setHex(hex);
    if (f >= 0) _ca.lerp(_cb.setHex(0xffffff), f); else _ca.multiplyScalar(1 + f);
    return _ca.getHex();
  }
  const RANK_IDS = ['E', 'D', 'C', 'B', 'A', 'S'];
  const RANK_COLORS = [0x9aa3ad, 0x4fd17a, 0x3fa9ff, 0xb44dff, 0xff8a1a, 0xff3d3d];
  const rankIdx = (r) => { const i = RANK_IDS.indexOf(String(r || 'E').toUpperCase()); return i < 0 ? (String(r).toUpperCase() === 'Z' ? 5 : 0) : i; };

  // ------------------------------------------------------------------
  // Géométries unitaires partagées
  // ------------------------------------------------------------------
  const GK = {};
  const gk = (key, fn) => GK[key] || (GK[key] = fn());
  const BOX = new T.BoxGeometry(1, 1, 1);
  const SPH = new T.SphereGeometry(1, 14, 10);
  const SPHLO = new T.SphereGeometry(1, 8, 6);
  const HEMI = new T.SphereGeometry(1, 14, 6, 0, TAU, 0, HPI);
  const CYL = new T.CylinderGeometry(1, 1, 1, 12);
  const CYL8 = new T.CylinderGeometry(1, 1, 1, 8);
  const CONE = new T.ConeGeometry(1, 1, 10);
  const CONE4 = new T.ConeGeometry(1, 1, 4);
  const OCTA = new T.OctahedronGeometry(1, 0);
  const ICO = new T.IcosahedronGeometry(1, 0);
  const cylT = (top, seg) => { seg = seg || 12; return gk('cylT' + top.toFixed(2) + '_' + seg, () => new T.CylinderGeometry(top, 1, 1, seg)); };
  const torus = (tube, arc, seg) => {
    arc = arc == null ? TAU : arc; seg = seg || 16;
    return gk('tor' + tube + '_' + arc.toFixed(3) + '_' + seg, () => new T.TorusGeometry(1, tube, 6, seg, arc));
  };
  // robe effilochée (cylindre ouvert, bas dentelé)
  const ROBE = gk('robe', () => {
    const g = new T.CylinderGeometry(0.42, 1, 1, 14, 3, true);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < -0.49) pos.setY(i, pos.getY(i) - ((i % 15) % 2 ? 0.22 : 0.02));
    }
    g.computeVertexNormals();
    return g;
  });
  // cape : demi-cylindre arrière ouvert (côté -Z)
  const CAPE = gk('cape', () => new T.CylinderGeometry(0.75, 1, 1, 10, 1, true, HPI, PI));
  // membrane d'aile de dragon : forme plane (X = envergure, -Z = vers l'arrière), bord de fuite festonné
  const WING = gk('dragonWing', () => {
    const sh = new T.Shape();
    sh.moveTo(0, 0.18); sh.lineTo(0.9, 0.42); sh.lineTo(1.9, 0.5); sh.lineTo(2.35, 0.32);
    sh.quadraticCurveTo(1.95, 0.0, 1.95, -0.42); sh.quadraticCurveTo(1.55, -0.2, 1.38, -0.62); sh.quadraticCurveTo(1.0, -0.36, 0.78, -0.7); sh.quadraticCurveTo(0.45, -0.38, 0, -0.42); sh.lineTo(0, 0.18);
    const g = new T.ShapeGeometry(sh, 6); g.rotateX(-HPI); return g;
  });

  // ------------------------------------------------------------------
  // Fusion de pièces → une géométrie par (os, couche)
  // pièce = { g, c, p:[x,y,z], s:[sx,sy,sz], r:[rx,ry,rz], ol }
  // ------------------------------------------------------------------
  const _m4 = new T.Matrix4(), _m4b = new T.Matrix4(), _m3 = new T.Matrix3();
  const _q = new T.Quaternion(), _eu = new T.Euler(), _va = new T.Vector3(), _vb = new T.Vector3(), _col = new T.Color();
  const NI = new WeakMap();
  const FLIP = [0, 2, 1];
  function nonIdx(g) {
    let n = NI.get(g);
    if (!n) {
      n = g.index ? g.toNonIndexed() : g;
      if (!n.attributes.normal) n.computeVertexNormals();
      NI.set(g, n);
    }
    return n;
  }
  function bbox(g) { if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; }
  function inflateF(size, s, t) { const S = size * Math.abs(s || 1); return S > 1e-4 ? Math.min(1 + 2 * t / S, 1.7) : 1; }

  function mergePieces(list, outline, thick) {
    let n = 0;
    for (const p of list) { if (outline && !p.ol) continue; n += nonIdx(p.g).attributes.position.count; }
    if (!n) return null;
    const pos = new Float32Array(n * 3);
    const nor = outline ? null : new Float32Array(n * 3);
    const col = outline ? null : new Float32Array(n * 3);
    let o = 0;
    for (const p of list) {
      if (outline && !p.ol) continue;
      const g = nonIdx(p.g);
      const pa = g.attributes.position.array, na = g.attributes.normal ? g.attributes.normal.array : null;
      const cnt = g.attributes.position.count;
      _eu.set(p.r[0], p.r[1], p.r[2], 'XYZ'); _q.setFromEuler(_eu);
      _m4.compose(_va.set(p.p[0], p.p[1], p.p[2]), _q, _vb.set(p.s[0], p.s[1], p.s[2]));
      if (outline) {
        const bb = bbox(p.g);
        const fx = inflateF(bb.max.x - bb.min.x, p.s[0], thick);
        const fy = inflateF(bb.max.y - bb.min.y, p.s[1], thick);
        const fz = inflateF(bb.max.z - bb.min.z, p.s[2], thick);
        _m4b.makeScale(fx, fy, fz);
        _m4b.setPosition((bb.max.x + bb.min.x) * 0.5 * (1 - fx), (bb.max.y + bb.min.y) * 0.5 * (1 - fy), (bb.max.z + bb.min.z) * 0.5 * (1 - fz));
        _m4.multiply(_m4b);
      } else {
        _m3.getNormalMatrix(_m4);
        _col.setHex(p.c);
      }
      const e = _m4.elements, m = _m3.elements;
      const flip = p.s[0] * p.s[1] * p.s[2] < 0;
      for (let i = 0; i < cnt; i++) {
        const k = flip ? (i - (i % 3)) + FLIP[i % 3] : i;
        const x = pa[k * 3], y = pa[k * 3 + 1], z = pa[k * 3 + 2], j = o * 3;
        pos[j] = e[0] * x + e[4] * y + e[8] * z + e[12];
        pos[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        pos[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (!outline) {
          const nx = na ? na[k * 3] : 0, ny = na ? na[k * 3 + 1] : 1, nz = na ? na[k * 3 + 2] : 0;
          const X = m[0] * nx + m[3] * ny + m[6] * nz, Y = m[1] * nx + m[4] * ny + m[7] * nz, Z = m[2] * nx + m[5] * ny + m[8] * nz;
          const L = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
          nor[j] = X / L; nor[j + 1] = Y / L; nor[j + 2] = Z / L;
          col[j] = _col.r; col[j + 1] = _col.g; col[j + 2] = _col.b;
        }
        o++;
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    if (nor) { geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); }
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return geo;
  }

  // rotation (Euler XYZ) qui aligne +Y sur la direction donnée
  const _up = new T.Vector3(0, 1, 0), _dir = new T.Vector3(), _qq = new T.Quaternion(), _ee = new T.Euler();
  function rotTo(x, y, z) {
    _dir.set(x, y, z);
    if (_dir.lengthSq() < 1e-9) return [0, 0, 0];
    _dir.normalize();
    _qq.setFromUnitVectors(_up, _dir);
    _ee.setFromQuaternion(_qq, 'XYZ');
    return [_ee.x, _ee.y, _ee.z];
  }

  // ------------------------------------------------------------------
  // Enregistreur de squelette
  // couches : solid, trans, glow (plein éclat), aura (additif translucide), eyes (émissif),
  //           blade (arme, contour), cape (double face)
  // ------------------------------------------------------------------
  const DEFAULT_OL = { solid: true, trans: true, blade: true, glow: false, aura: false, eyes: false, cape: false };
  class Rig {
    constructor() {
      this.root = new T.Group(); this.rig = new T.Group(); this.rig.name = 'rig'; this.root.add(this.rig);
      this.bones = { root: this.rig }; this.pieces = {}; this.order = []; this.fns = [];
    }
    bone(name, parent, x, y, z) {
      const g = new T.Group(); g.name = name; g.position.set(x || 0, y || 0, z || 0);
      (this.bones[parent] || this.rig).add(g); this.bones[name] = g; return g;
    }
    add(bone, layer, geo, color, p, s, r, ol) {
      if (!this.bones[bone]) bone = 'root';
      const L = layer || 'solid', key = bone + '|' + L;
      if (!this.pieces[key]) { this.pieces[key] = []; this.order.push(key); }
      if (s == null) s = [1, 1, 1]; else if (typeof s === 'number') s = [s, s, s];
      this.pieces[key].push({ g: geo, c: color, p: p || [0, 0, 0], s, r: r || [0, 0, 0], ol: ol != null ? !!ol : !!DEFAULT_OL[L] });
    }
    // segment (boîte/cylindre) entre deux points ; w = épaisseur
    seg(bone, layer, geo, color, a, b, w, d, ol) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-3;
      this.add(bone, layer, geo, color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [w, len, d == null ? w : d], rotTo(dx, dy, dz), ol);
    }
    // animation d'ambiance : fn(t, bones) appelée au rendu (pas de dépendance au game)
    fx(fn) { this.fns.push(fn); }
  }

  const OUT_MAT = new T.MeshBasicMaterial({ color: 0x000000, side: T.BackSide }); OUT_MAT.userData.shared = true;
  const GEO_CACHE = {};

  function assemble(R, key, o) {
    o = o || {};
    let cache = GEO_CACHE[key];
    const build = !cache;
    if (build) cache = GEO_CACHE[key] = {};
    const mats = {}, flash = [], meshes = {};
    const toon = G.GFX.toon;
    const getMat = (L) => {
      if (mats[L]) return mats[L];
      let m;
      switch (L) {
        case 'glow': m = new T.MeshBasicMaterial({ vertexColors: true }); break;
        case 'aura': m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: o.auraOpacity || 0.5, blending: T.AdditiveBlending, depthWrite: false }); break;
        case 'trans': m = toon(0xffffff, { vertexColors: true, transparent: true, opacity: o.transOpacity || 0.72, depthWrite: false }); flash.push(m); break;
        case 'cape': m = toon(0xffffff, { vertexColors: true, side: T.DoubleSide }); flash.push(m); break;
        case 'eyes': m = toon(0xffffff, { vertexColors: true, emissive: o.eyeColor != null ? o.eyeColor : 0xb44dff, emissiveIntensity: 0.9 }); break;
        case 'blade': m = toon(0xffffff, { vertexColors: true, emissive: o.bladeEmissive != null ? o.bladeEmissive : 0x000000, emissiveIntensity: 0.6 }); flash.push(m); break;
        default: m = toon(0xffffff, { vertexColors: true }); flash.push(m);
      }
      return (mats[L] = m);
    };
    const boneNames = [];
    for (const k of R.order) {
      const i = k.indexOf('|');
      const bone = k.slice(0, i), L = k.slice(i + 1);
      if (boneNames.indexOf(bone) < 0) boneNames.push(bone);
      let geo = cache[k];
      if (build) { geo = cache[k] = mergePieces(R.pieces[k], false, 0); if (geo) geo.userData.shared = true; }
      if (!geo) continue;
      const mesh = new T.Mesh(geo, getMat(L));
      mesh.castShadow = L !== 'aura';
      mesh.receiveShadow = false;
      mesh.userData.layer = L;
      if (L === 'aura') mesh.renderOrder = 2;
      R.bones[bone].add(mesh);
      (meshes[bone] = meshes[bone] || {})[L] = mesh;
    }
    for (const bone of boneNames) {
      const ok = 'OL|' + bone;
      let geo = cache[ok];
      if (build) {
        const all = [];
        for (const k of R.order) if (k.slice(0, k.indexOf('|')) === bone) for (const p of R.pieces[k]) all.push(p);
        geo = cache[ok] = mergePieces(all, true, o.outline != null ? o.outline : 0.03); if (geo) geo.userData.shared = true;
      }
      if (!geo) continue;
      const m = new T.Mesh(geo, OUT_MAT);
      m.userData.isOutline = true;
      R.bones[bone].add(m);
    }
    return { mats, flash, meshes };
  }

  // userData compatible G.GFX.animateCharacter
  function finish(R, asm, info, kind) {
    const root = R.root, rig = R.rig, B = R.bones, ud = root.userData, sc = info.scale || 1;
    ud.kind = kind;
    ud.rig = rig;
    ud.mats = asm.flash;
    ud.height = (info.height || 1.8) * sc;
    ud.radius = (info.radius || 0.5) * sc;
    ud.baseScale = sc;
    ud.baseY = info.baseY || 0;
    ud.float = !!info.float;
    ud.walkSpeed = info.walkSpeed || 9;
    ud.phase = Math.random() * TAU;
    ud.eyes = asm.mats.eyes ? [asm.mats.eyes] : [];
    for (const k of ['armL', 'armR', 'legL', 'legR', 'head', 'body']) if (B[k]) ud[k] = B[k];
    ud.parts = {};
    for (const k in B) if (k !== 'root') ud.parts[k] = B[k];
    ud.rest = {};
    for (const k in B) if (k !== 'root') ud.rest[k] = [B[k].rotation.x, B[k].rotation.y, B[k].rotation.z];
    rig.position.y = ud.baseY;
    rig.scale.setScalar(sc);
    ud.meshes = asm.meshes;
    ud.auras = [];
    // animations d'ambiance (flammes, orbes…) pilotées par le rendu d'un mesh du modèle
    if (R.fns.length) {
      let host = null;
      for (const b in asm.meshes) { for (const L in asm.meshes[b]) { host = asm.meshes[b][L]; break; } if (host) break; }
      if (host) {
        const fns = R.fns;
        host.onBeforeRender = function () {
          const t = nowSec();
          for (let i = 0; i < fns.length; i++) { try { fns[i](t, B); } catch (e) { /* ne casse pas le rendu */ } }
        };
      }
    }
    rig.traverse(o => { if (o.isMesh && !o.userData.isOutline) o.userData.owner = kind; });
    return root;
  }

  // ==================================================================
  // HÉROS
  // ==================================================================
  const SIDES = [['L', 1], ['R', -1]];

  function heroSkeleton(R) {
    R.bone('legL', 'root', 0.16, 0.62, 0); R.bone('legR', 'root', -0.16, 0.62, 0);
    R.bone('body', 'root', 0, 0.62, 0);
    R.bone('head', 'body', 0, 0.72, 0);
    R.bone('armL', 'body', 0.37, 0.44, 0); R.bone('armR', 'body', -0.37, 0.44, 0);
    R.bone('wristL', 'armL', 0, -0.42, 0.03); R.bone('wristR', 'armR', 0, -0.42, 0.03);
  }
  function heroLegs(R, p) {
    for (const [s] of SIDES) {
      const b = 'leg' + s;
      R.add(b, 'solid', CYL, p.cloth, [0, -0.2, 0], [0.11, 0.42, 0.11]);
      R.add(b, 'solid', CYL, shade(p.boot, 0.15), [0, -0.42, 0.01], [0.125, 0.08, 0.125]);
      R.add(b, 'solid', SPH, p.boot, [0, -0.53, 0.04], [0.13, 0.1, 0.18]);
    }
  }
  function heroArms(R, p) {
    for (const [s] of SIDES) {
      const b = 'arm' + s;
      R.add(b, 'solid', CYL, p.sleeve, [0, -0.17, 0], [0.085, 0.36, 0.085]);
      R.add(b, 'solid', CYL, p.bracer || p.sleeve, [0, -0.31, 0], [0.1, 0.1, 0.1]);
      R.add(b, 'solid', SPH, p.glove, [0, -0.4, 0.01], 0.1);
    }
  }
  // visage chibi : yeux, sourcils, joues, bouche (copie du style makeHero)
  function heroFace(R, skin, browC, o) {
    o = o || {};
    R.add('head', 'solid', SPH, skin, [0, 0.05, 0], [0.4, 0.38, 0.38]);
    for (const [, sx] of SIDES) {
      R.add('head', 'solid', SPH, o.eyeDark != null ? o.eyeDark : 0x1d1d2b, [sx * 0.14, 0.03, 0.335], [0.06, 0.09, 0.04], null, false);
      R.add('head', 'glow', SPHLO, o.glint != null ? o.glint : 0xffffff, [sx * 0.14 + 0.02, 0.07, 0.37], [0.022, 0.026, 0.015]);
      R.add('head', 'solid', BOX, browC, [sx * 0.14, 0.15, 0.335], [0.1, 0.025, 0.03], [0, 0, -sx * 0.12], false);
      if (!o.noBlush) R.add('head', 'solid', SPHLO, 0xff9a9a, [sx * 0.25, -0.06, 0.275], [0.06, 0.03, 0.02], [0, sx * 0.6, 0], false);
      if (o.ears !== false) R.add('head', 'solid', SPH, skin, [sx * 0.39, 0.02, 0], [0.07, 0.1, 0.07]);
    }
    if (!o.noMouth) R.add('head', 'solid', BOX, 0x8a3b2e, [0, -0.12, 0.345], [0.08, 0.022, 0.02], null, false);
    R.add('head', 'solid', SPHLO, shade(skin, -0.08), [0, -0.03, 0.36], 0.03, null, false);
    R.add('body', 'solid', CYL, skin, [0, 0.6, 0], [0.1, 0.12, 0.1]);
  }
  function bangs(R, hair, hairD, y, z) {
    R.add('head', 'solid', CONE, hair, [0, y, z], [0.07, 0.17, 0.06], [PI - 0.45, 0, 0]);
    R.add('head', 'solid', CONE, hairD, [0.29, y - 0.05, z - 0.1], [0.08, 0.22, 0.07], [PI - 0.3, 0, 0.25]);
    R.add('head', 'solid', CONE, hair, [-0.29, y - 0.05, z - 0.1], [0.08, 0.22, 0.07], [PI - 0.3, 0, -0.25]);
    R.add('head', 'solid', CONE, hairD, [0.15, y + 0.03, z - 0.01], [0.06, 0.12, 0.05], [PI - 0.5, 0, 0.35]);
    R.add('head', 'solid', CONE, hair, [-0.15, y + 0.03, z - 0.01], [0.06, 0.12, 0.05], [PI - 0.5, 0, -0.35]);
  }

  function heroFinish(R, key, classId, info, bladeBone, bladeLayer, wristR, wristL, asmOpts) {
    const asm = assemble(R, key, Object.assign({ outline: 0.03 }, asmOpts || {}));
    R.bones.wristR.rotation.x = wristR;
    R.bones.wristL.rotation.x = wristL;
    finish(R, asm, { height: info.height || 1.95, radius: 0.5, walkSpeed: 10 }, 'hero');
    const ud = R.root.userData;
    ud.classId = classId;
    ud.wristRest = wristR;
    ud.blade = (asm.meshes[bladeBone] && asm.meshes[bladeBone][bladeLayer]) || null;
    ud.glow = { epee: [], dague: [], feu: [] };
    ud.weaponLevels = { epee: 1, dague: 1, feu: 1 };
    ud.rest.wristR = [wristR, 0, 0]; ud.rest.wristL = [wristL, 0, 0];
    return R.root;
  }

  // ---------------- ASSASSIN : capuche sombre, masque, deux lames ----------------
  function buildAssassin(opts) {
    opts = opts || {};
    const skin = opts.skin != null ? opts.skin : 0xf2c9a4;
    const P = { main: 0x2a2d45, mainD: 0x161827, accent: 0xe63946, cloth: 0x1d1f30, boot: 0x2b2b3a, sleeve: 0x2a2d45, bracer: 0xe63946, glove: 0x14151f };
    const R = new Rig(); heroSkeleton(R); heroLegs(R, P); heroArms(R, P);
    heroFace(R, skin, 0x14151f, { ears: false, noMouth: true });
    for (const [s] of SIDES) R.add('leg' + s, 'solid', CYL, P.accent, [0, -0.3, 0], [0.118, 0.05, 0.118]);
    // capuche + masque
    R.add('head', 'solid', HEMI, P.main, [0, 0.07, -0.03], [0.47, 0.47, 0.47], [-0.45, 0, 0]);
    R.add('head', 'solid', SPH, P.main, [0, -0.02, -0.14], [0.44, 0.42, 0.36]);
    R.add('head', 'solid', CONE, P.mainD, [0, 0.22, -0.42], [0.12, 0.34, 0.12], [-1.9, 0, 0]);
    R.add('head', 'solid', torus(0.1), P.accent, [0, 0.17, 0.0], [0.4, 0.4, 0.4], [HPI - 0.12, 0, 0]);
    R.add('head', 'solid', SPH, P.mainD, [0, -0.13, 0.2], [0.31, 0.15, 0.2]);
    R.add('head', 'solid', CONE4, P.accent, [0, 0.19, 0.4], [0.05, 0.12, 0.02], [PI + 0.2, 0, 0], false);
    bangs(R, P.mainD, shade(P.mainD, 0.15), 0.15, 0.35);
    // tenue
    R.add('body', 'solid', cylT(0.85), P.main, [0, 0.27, 0], [0.31, 0.54, 0.27]);
    R.add('body', 'solid', BOX, P.accent, [0, 0.3, 0.255], [0.06, 0.6, 0.03], [0, 0, 0.75], false);
    R.add('body', 'solid', BOX, P.mainD, [0, 0.3, 0.26], [0.06, 0.6, 0.03], [0, 0, -0.75], false);
    R.add('body', 'solid', CYL, 0x14151f, [0, 0.06, 0], [0.33, 0.08, 0.29]);
    R.add('body', 'solid', BOX, 0xc9d1dd, [0, 0.06, 0.29], [0.08, 0.07, 0.03]);
    R.add('body', 'solid', cylT(0.85), P.mainD, [0, -0.05, 0], [0.34, 0.16, 0.3]);
    R.add('body', 'solid', torus(0.38), P.accent, [0, 0.55, 0], [0.22, 0.21, 0.2], [HPI, 0, 0]);
    R.add('body', 'glow', OCTA, 0xff4d6d, [0, 0.5, 0.25], [0.04, 0.05, 0.03]);
    // écharpe animée par ANIM.hero (os 'scarf')
    R.bone('scarf', 'body', 0.08, 0.56, -0.2);
    R.add('scarf', 'solid', BOX, P.accent, [0, -0.06, -0.14], [0.12, 0.04, 0.34], [-0.5, 0, 0]);
    R.add('scarf', 'solid', BOX, shade(P.accent, -0.2), [-0.09, -0.1, -0.1], [0.1, 0.035, 0.26], [-0.7, 0.2, 0]);
    // lames croisées dans le dos
    R.add('body', 'solid', BOX, 0x3a3a4a, [0, 0.3, -0.3], [0.08, 0.64, 0.05], [0, 0, 0.7]);
    R.add('body', 'solid', BOX, 0x3a3a4a, [0, 0.3, -0.32], [0.08, 0.64, 0.05], [0, 0, -0.7]);
    R.add('body', 'solid', CYL8, P.accent, [-0.24, 0.58, -0.3], [0.03, 0.12, 0.03], [0, 0, 0.7]);
    R.add('body', 'solid', CYL8, P.accent, [0.24, 0.58, -0.32], [0.03, 0.12, 0.03], [0, 0, -0.7]);
    // kunaï à la ceinture
    R.add('body', 'solid', BOX, 0x8a8f9c, [0.3, 0.0, 0.1], [0.04, 0.2, 0.05], [0.25, 0, 0.2]);
    // deux lames courbes (os poignets)
    for (const w of ['wristR', 'wristL']) {
      R.add(w, 'solid', CYL8, 0x14151f, [0, 0, -0.02], [0.03, 0.14, 0.03], [HPI, 0, 0]);
      R.add(w, 'solid', BOX, P.accent, [0, 0, 0.06], [0.16, 0.04, 0.05]);
      R.add(w, 'blade', BOX, 0xe9eef7, [0, 0, 0.26], [0.06, 0.03, 0.36]);
      R.add(w, 'blade', CONE4, 0xe9eef7, [0, 0.03, 0.5], [0.03, 0.14, 0.012], [HPI + 0.3, 0, 0]);
      R.add(w, 'glow', BOX, 0xff4d6d, [0, -0.02, 0.25], [0.012, 0.01, 0.34], null, false);
    }
    return heroFinish(R, 'hero|Assassin|' + skin, 'Voleur', { height: 1.95 }, 'wristR', 'blade', -0.25, -0.25, { bladeEmissive: 0x331018 });
  }

  // ---------------- ARCHER : capuche verte à plume, arc, carquois ----------------
  function buildArcher(opts) {
    opts = opts || {};
    const skin = opts.skin != null ? opts.skin : 0xffd2a8;
    const hair = opts.hair != null ? opts.hair : 0x8a5a2e, hairD = shade(hair, -0.25);
    const P = { main: 0x3f9a50, mainD: 0x2a6b38, leather: 0x8a5a32, trim: 0xe6c35c, cloth: 0x5b4630, boot: 0x5a3a1e, sleeve: 0x3f9a50, bracer: 0x8a5a32, glove: 0x7a4b2a };
    const R = new Rig(); heroSkeleton(R); heroLegs(R, P); heroArms(R, P);
    heroFace(R, skin, hairD, {});
    // cheveux + bonnet de chasseur
    R.add('head', 'solid', SPH, hair, [0, 0.0, -0.12], [0.4, 0.36, 0.3]);
    bangs(R, hair, hairD, 0.17, 0.36);
    R.add('head', 'solid', HEMI, P.main, [0, 0.12, -0.02], [0.43, 0.38, 0.43], [-0.3, 0, 0]);
    R.add('head', 'solid', CYL, P.mainD, [0, 0.2, 0.04], [0.5, 0.035, 0.5], [-0.22, 0, 0]);
    R.add('head', 'solid', CYL, P.trim, [0, 0.25, 0.02], [0.43, 0.04, 0.43], [-0.22, 0, 0]);
    R.add('head', 'solid', CONE, 0xe0463a, [0.22, 0.4, -0.08], [0.05, 0.42, 0.025], [0.2, 0, -0.75], false);
    R.add('head', 'solid', CONE, 0xf4f4f0, [0.3, 0.36, -0.1], [0.04, 0.3, 0.02], [0.2, 0, -0.9], false);
    // tunique de cuir
    R.add('body', 'solid', cylT(0.85), P.main, [0, 0.27, 0], [0.31, 0.54, 0.27]);
    R.add('body', 'solid', cylT(0.9), P.leather, [0, 0.19, 0.0], [0.325, 0.3, 0.285]);
    R.add('body', 'solid', BOX, 0x4a2c18, [0, 0.3, 0.26], [0.07, 0.6, 0.03], [0, 0, 0.7], false);
    R.add('body', 'solid', CYL, 0x3a2414, [0, 0.06, 0], [0.33, 0.08, 0.29]);
    R.add('body', 'solid', BOX, P.trim, [0, 0.06, 0.29], [0.08, 0.07, 0.03]);
    R.add('body', 'solid', cylT(0.85), P.mainD, [0, -0.05, 0], [0.34, 0.16, 0.3]);
    R.add('body', 'solid', torus(0.38), P.mainD, [0, 0.55, 0], [0.24, 0.22, 0.22], [HPI, 0, 0]);
    R.add('body', 'glow', OCTA, 0x9affc0, [0, 0.5, 0.25], [0.04, 0.05, 0.03]);
    // carquois dans le dos + flèches
    R.add('body', 'solid', CYL, P.leather, [-0.12, 0.33, -0.34], [0.1, 0.56, 0.1], [0.18, 0, 0.3]);
    R.add('body', 'solid', CYL, P.trim, [-0.12, 0.33, -0.34], [0.105, 0.06, 0.105], [0.18, 0, 0.3]);
    for (let k = 0; k < 3; k++) {
      const ox = -0.18 + k * 0.045;
      R.add('body', 'solid', CYL8, 0x6b4226, [ox - 0.05, 0.7, -0.36 + k * 0.01], [0.014, 0.28, 0.014], [0.18, 0, 0.3]);
      R.add('body', 'solid', CONE4, 0xf4f4f0, [ox - 0.12, 0.84, -0.37 + k * 0.01], [0.04, 0.1, 0.012], [0.18, 0, 0.3 + (k - 1) * 0.1], false);
    }
    // arc long (main gauche) : arc de cercle dans le plan YZ, ventre vers +Z, corde droite
    R.add('wristL', 'blade', torus(0.05, 2.2), 0x8a5a2e, [0, 0, -0.32], [0.62, 0.62, 0.62], [0, -HPI, -1.1]);
    R.add('wristL', 'blade', torus(0.068, 0.5), P.trim, [0, 0, -0.32], [0.62, 0.62, 0.62], [0, -HPI, -0.25]);
    R.add('wristL', 'glow', BOX, 0xeafff0, [0, 0, -0.05], [0.008, 1.08, 0.008], null, false);
    R.add('wristL', 'solid', SPH, P.glove, [0, 0, 0.0], 0.1);
    // pointe de flèche posée dans la main droite
    R.add('wristR', 'solid', CYL8, 0x6b4226, [0, 0, 0.18], [0.014, 0.5, 0.014], [HPI, 0, 0]);
    R.add('wristR', 'glow', OCTA, 0x9affc0, [0, 0, 0.45], [0.025, 0.025, 0.05]);
    return heroFinish(R, 'hero|Archer|' + hair + '|' + skin, 'Archer', { height: 2.0 }, 'wristL', 'blade', -0.45, -0.1);
  }

  // ---------------- PALADIN : armure argent/or, bouclier, épée sacrée, halo ----------------
  function buildPaladin(opts) {
    opts = opts || {};
    const skin = opts.skin != null ? opts.skin : 0xffd2a8;
    const hair = opts.hair != null ? opts.hair : 0xf3d77a;
    const P = { silver: 0xdfe6f2, silverD: 0x9aa6bd, gold: 0xffc933, blue: 0x2d5fd1, blueD: 0x1f3d8a, cloth: 0x26325c, boot: 0x8a95aa, sleeve: 0xb7c2d8, bracer: 0xffc933, glove: 0xdfe6f2 };
    const R = new Rig(); heroSkeleton(R); heroLegs(R, P); heroArms(R, P);
    heroFace(R, skin, shade(hair, -0.2), {});
    // casque ouvert + crête ailée + halo
    R.add('head', 'solid', SPH, hair, [0, 0.0, -0.12], [0.4, 0.36, 0.3]);
    bangs(R, hair, shade(hair, -0.2), 0.17, 0.36);
    R.add('head', 'solid', HEMI, P.silver, [0, 0.1, -0.02], [0.44, 0.38, 0.44], [-0.3, 0, 0]);
    R.add('head', 'solid', CYL, P.gold, [0, 0.2, 0.03], [0.45, 0.04, 0.45], [-0.3, 0, 0]);
    R.add('head', 'solid', BOX, P.silver, [0.4, 0.0, 0.05], [0.05, 0.22, 0.14]);
    R.add('head', 'solid', BOX, P.silver, [-0.4, 0.0, 0.05], [0.05, 0.22, 0.14]);
    for (const [, sx] of SIDES) {
      R.add('head', 'solid', CONE, P.gold, [sx * 0.46, 0.22, -0.02], [0.05, 0.34, 0.03], [0, 0, -sx * 0.9]);
      R.add('head', 'solid', CONE, P.gold, [sx * 0.52, 0.12, -0.02], [0.04, 0.26, 0.03], [0, 0, -sx * 1.25]);
    }
    R.add('head', 'glow', SPH, 0xfff2b0, [0, 0.22, 0.4], [0.05, 0.05, 0.03]);
    R.add('head', 'glow', torus(0.07), 0xffe58a, [0, 0.66, -0.04], [0.3, 0.3, 0.3], [HPI, 0, 0]);
    // armure
    R.add('body', 'solid', cylT(0.85), P.silver, [0, 0.27, 0], [0.32, 0.54, 0.28]);
    R.add('body', 'solid', SPH, shade(P.silver, 0.2), [0, 0.33, 0.17], [0.24, 0.2, 0.12]);
    R.add('body', 'solid', BOX, P.gold, [0, 0.36, 0.28], [0.05, 0.22, 0.03], null, false);
    R.add('body', 'solid', BOX, P.gold, [0, 0.4, 0.28], [0.16, 0.05, 0.03], null, false);
    R.add('body', 'solid', CYL, 0x5a3a1e, [0, 0.06, 0], [0.335, 0.09, 0.295]);
    R.add('body', 'solid', BOX, P.gold, [0, 0.06, 0.295], [0.1, 0.08, 0.03]);
    R.add('body', 'solid', cylT(0.9), P.blueD, [0, -0.04, 0], [0.34, 0.14, 0.3]);
    R.add('body', 'solid', BOX, P.blue, [0, -0.17, 0.27], [0.26, 0.5, 0.03], [-0.08, 0, 0]);
    R.add('body', 'solid', BOX, P.gold, [0, -0.17, 0.29], [0.04, 0.46, 0.015], [-0.08, 0, 0], false);
    R.add('body', 'solid', torus(0.38), P.gold, [0, 0.55, 0], [0.24, 0.23, 0.22], [HPI, 0, 0]);
    // cape (couche double face)
    R.add('body', 'cape', CAPE, P.blue, [0, 0.12, -0.04], [0.36, 0.95, 0.33]);
    // épaulières
    for (const [s, sx] of SIDES) {
      R.add('arm' + s, 'solid', SPH, P.silver, [sx * 0.03, 0.03, 0], [0.19, 0.15, 0.19]);
      R.add('arm' + s, 'solid', CYL, P.gold, [sx * 0.03, -0.04, 0], [0.192, 0.035, 0.192]);
    }
    // bouclier rond (os du bras gauche)
    R.add('armL', 'solid', CYL, P.blueD, [0.1, -0.3, 0.22], [0.31, 0.06, 0.31], [HPI, 0, 0]);
    R.add('armL', 'solid', torus(0.11), P.gold, [0.1, -0.3, 0.255], [0.31, 0.31, 0.31]);
    R.add('armL', 'solid', BOX, P.gold, [0.1, -0.3, 0.27], [0.07, 0.42, 0.02], null, false);
    R.add('armL', 'solid', BOX, P.gold, [0.1, -0.26, 0.27], [0.3, 0.07, 0.02], null, false);
    R.add('armL', 'glow', SPH, 0xfff2b0, [0.1, -0.26, 0.29], 0.05);
    // épée sacrée
    R.add('wristR', 'solid', CYL8, 0x5a3a1e, [0, 0, -0.02], [0.035, 0.2, 0.035], [HPI, 0, 0]);
    R.add('wristR', 'solid', SPH, P.gold, [0, 0, -0.13], 0.05);
    R.add('wristR', 'solid', BOX, P.gold, [0, 0, 0.09], [0.34, 0.06, 0.07]);
    R.add('wristR', 'blade', BOX, 0xfff6d6, [0, 0, 0.5], [0.1, 0.035, 0.78]);
    R.add('wristR', 'blade', CONE4, 0xfff6d6, [0, 0, 0.95], [0.05, 0.14, 0.0175], [HPI, 0, 0]);
    R.add('wristR', 'glow', BOX, 0xffe58a, [0, 0.02, 0.48], [0.02, 0.006, 0.66], null, false);
    return heroFinish(R, 'hero|Paladin|' + hair + '|' + skin, 'Paladin', { height: 2.05 }, 'wristR', 'blade', -0.5, 0, { bladeEmissive: 0x4a3a10, auraOpacity: 0.5 });
  }

  // ---------------- ÉLÉMENTALISTE : robe indigo, orbes glace/foudre, bâton cristal ----------------
  function buildElementaliste(opts) {
    opts = opts || {};
    const skin = opts.skin != null ? opts.skin : 0xffd9bd;
    const hair = opts.hair != null ? opts.hair : 0xcfe9ff;
    const P = { main: 0x2c3c86, mainD: 0x1b2558, ice: 0x8fe8ff, bolt: 0xffe14d, trim: 0xdfe8ff, cloth: 0x1b2558, boot: 0x2a3366, sleeve: 0x2c3c86, bracer: 0x8fe8ff, glove: 0xffd9bd };
    const R = new Rig(); heroSkeleton(R); heroLegs(R, P);
    // bras à manches larges
    for (const [s] of SIDES) {
      const b = 'arm' + s;
      R.add(b, 'solid', cylT(0.55), P.sleeve, [0, -0.2, 0], [0.14, 0.4, 0.14]);
      R.add(b, 'solid', torus(0.2), s === 'L' ? P.ice : P.bolt, [0, -0.39, 0], [0.135, 0.135, 0.3], [HPI, 0, 0]);
      R.add(b, 'solid', SPH, P.glove, [0, -0.42, 0.01], 0.085);
    }
    heroFace(R, skin, shade(hair, -0.4), {});
    // cheveux blanc-bleu en pointes
    R.add('head', 'solid', HEMI, hair, [0, 0.07, -0.02], [0.43, 0.42, 0.43], [-0.28, 0, 0]);
    R.add('head', 'solid', SPH, hair, [0, 0.0, -0.12], [0.4, 0.36, 0.3]);
    bangs(R, hair, shade(hair, -0.2), 0.17, 0.36);
    R.add('head', 'solid', CONE, hair, [0, 0.47, -0.05], [0.1, 0.28, 0.1], [-0.5, 0, 0]);
    R.add('head', 'solid', CONE, P.ice, [0.17, 0.42, 0.0], [0.08, 0.26, 0.08], [-0.2, 0, -0.55]);
    R.add('head', 'solid', CONE, P.bolt, [-0.17, 0.42, 0.0], [0.08, 0.26, 0.08], [-0.2, 0, 0.55]);
    // diadème à gemme
    R.add('head', 'solid', torus(0.07), 0xdfe8ff, [0, 0.19, 0.0], [0.4, 0.4, 0.4], [HPI - 0.12, 0, 0]);
    R.add('head', 'glow', OCTA, P.ice, [0, 0.2, 0.395], [0.05, 0.07, 0.03]);
    // robe
    R.add('body', 'solid', cylT(0.8), P.main, [0, 0.27, 0], [0.3, 0.54, 0.27]);
    R.add('body', 'solid', cylT(0.62), P.main, [0, -0.2, 0], [0.48, 0.5, 0.44]);
    R.add('body', 'solid', torus(0.18), P.trim, [0, -0.43, 0], [0.48, 0.44, 0.3], [HPI, 0, 0]);
    R.add('body', 'solid', BOX, P.ice, [-0.12, -0.15, 0.33], [0.07, 0.5, 0.03], [-0.37, 0, 0], false);
    R.add('body', 'solid', BOX, P.bolt, [0.12, -0.15, 0.33], [0.07, 0.5, 0.03], [-0.37, 0, 0], false);
    R.add('body', 'solid', CYL, P.trim, [0, 0.06, 0], [0.31, 0.07, 0.28]);
    R.add('body', 'solid', cylT(1.3), P.mainD, [0, 0.56, 0], [0.2, 0.1, 0.2]);
    R.add('body', 'glow', OCTA, P.ice, [-0.06, 0.4, 0.27], [0.04, 0.06, 0.03]);
    R.add('body', 'glow', OCTA, P.bolt, [0.06, 0.4, 0.27], [0.04, 0.06, 0.03]);
    // épaulettes : cristaux de glace à gauche, éclair à droite
    for (let k = 0; k < 3; k++) R.add('armL', 'solid', CONE, 0xbdf1ff, [0.02 + k * 0.05, 0.1 + (k === 1 ? 0.06 : 0), (k - 1) * 0.07], [0.05, 0.2 - k * 0.03, 0.05], [0, 0, -0.5 + k * 0.3]);
    R.add('armR', 'glow', BOX, P.bolt, [-0.02, 0.15, 0.0], [0.04, 0.12, 0.04], [0, 0, 0.5]);
    R.add('armR', 'glow', BOX, P.bolt, [-0.06, 0.07, 0.0], [0.04, 0.12, 0.04], [0, 0, -0.5]);
    R.add('armR', 'glow', BOX, P.bolt, [-0.02, 0.0, 0.0], [0.04, 0.12, 0.04], [0, 0, 0.5]);
    // orbes en orbite (os 'orbs' tournant)
    R.bone('orbs', 'body', 0, 0.62, 0);
    R.add('orbs', 'glow', ICO, P.ice, [0.62, 0.0, 0], [0.12, 0.12, 0.12]);
    R.add('orbs', 'aura', ICO, P.ice, [0.62, 0.0, 0], [0.2, 0.2, 0.2]);
    R.add('orbs', 'glow', OCTA, P.bolt, [-0.62, 0.0, 0], [0.11, 0.15, 0.11]);
    R.add('orbs', 'aura', OCTA, P.bolt, [-0.62, 0.0, 0], [0.19, 0.24, 0.19]);
    R.fx((t, B) => { if (B.orbs) { B.orbs.rotation.y = t * 1.6; B.orbs.position.y = 0.62 + Math.sin(t * 2.1) * 0.06; } });
    // bâton à cristaux jumeaux
    R.add('wristR', 'solid', CYL8, 0x6a7ac0, [0, 0, 0.2], [0.035, 1.3, 0.035], [HPI, 0, 0]);
    R.add('wristR', 'solid', torus(0.1), P.trim, [0, 0, 0.84], [0.1, 0.1, 0.1]);
    R.add('wristR', 'solid', SPHLO, P.trim, [0, 0, -0.45], 0.05);
    R.add('wristR', 'blade', ICO, P.ice, [0.0, 0.05, 0.98], [0.1, 0.1, 0.16], [0, 0, 0.3]);
    R.add('wristR', 'glow', OCTA, P.bolt, [0.0, -0.09, 0.9], [0.05, 0.05, 0.1]);
    return heroFinish(R, 'hero|Elementaliste|' + hair + '|' + skin, 'Mage', { height: 2.2 }, 'wristR', 'blade', -1.47, 0, { bladeEmissive: 0x2a8fff });
  }

  // ---------------- NÉCROMANCIEN : robe noire/violette, capuche, faux, grimoire, flammes d'ombre ----------------
  function buildNecromancien(opts) {
    opts = opts || {};
    const P = { main: 0x15101f, mainD: 0x0b0812, violet: 0x7a35e0, violetL: 0xb56bff, bone: 0xe8e0cf, cloth: 0x100c19, boot: 0x1a1426, sleeve: 0x15101f, bracer: 0x7a35e0, glove: 0x241a38 };
    const R = new Rig(); heroSkeleton(R); heroLegs(R, P); heroArms(R, P);
    // visage dans l'ombre de la capuche : vide sombre + yeux violets
    R.add('head', 'solid', SPH, 0xcdbfd9, [0, 0.05, 0], [0.4, 0.38, 0.38]);
    R.add('head', 'solid', SPH, 0x0a0710, [0, 0.03, 0.1], [0.36, 0.34, 0.3]);
    for (const [, sx] of SIDES) {
      R.add('head', 'eyes', SPHLO, P.violetL, [sx * 0.13, 0.06, 0.34], [0.065, 0.045, 0.03]);
      R.add('head', 'glow', SPHLO, 0xffffff, [sx * 0.13, 0.06, 0.37], [0.02, 0.016, 0.01]);
    }
    R.add('body', 'solid', CYL, 0xcdbfd9, [0, 0.6, 0], [0.1, 0.12, 0.1]);
    // capuche profonde
    R.add('head', 'solid', HEMI, P.main, [0, 0.06, -0.02], [0.5, 0.5, 0.5], [-0.35, 0, 0]);
    R.add('head', 'solid', SPH, P.main, [0, -0.03, -0.14], [0.46, 0.46, 0.38]);
    R.add('head', 'solid', torus(0.13), P.violet, [0, 0.07, 0.05], [0.44, 0.44, 0.44], [-HPI - 0.35, 0, 0]);
    R.add('head', 'solid', CONE, P.main, [0, 0.12, -0.46], [0.16, 0.42, 0.16], [-2.0, 0, 0]);
    R.add('head', 'solid', CONE, P.violet, [0.2, 0.38, 0.0], [0.05, 0.24, 0.05], [0, 0, -0.5]);
    R.add('head', 'solid', CONE, P.violet, [-0.2, 0.38, 0.0], [0.05, 0.24, 0.05], [0, 0, 0.5]);
    // robe effilochée
    R.add('body', 'solid', cylT(0.8), P.main, [0, 0.27, 0], [0.31, 0.54, 0.28]);
    R.add('body', 'solid', ROBE, P.main, [0, -0.2, 0], [0.5, 0.52, 0.46]);
    R.add('body', 'solid', torus(0.16), P.violet, [0, -0.45, 0], [0.5, 0.46, 0.3], [HPI, 0, 0]);
    R.add('body', 'solid', BOX, P.violet, [0, -0.15, 0.34], [0.07, 0.5, 0.03], [-0.37, 0, 0], false);
    R.add('body', 'solid', CYL, 0x2a1d44, [0, 0.06, 0], [0.32, 0.07, 0.29]);
    R.add('body', 'solid', SPH, P.bone, [0, 0.06, 0.3], [0.085, 0.1, 0.07]);
    R.add('body', 'solid', SPHLO, 0x0a0710, [0.025, 0.075, 0.355], [0.02, 0.025, 0.012], null, false);
    R.add('body', 'solid', SPHLO, 0x0a0710, [-0.025, 0.075, 0.355], [0.02, 0.025, 0.012], null, false);
    R.add('body', 'solid', cylT(1.3), P.mainD, [0, 0.56, 0], [0.21, 0.1, 0.21]);
    R.add('body', 'glow', OCTA, P.violetL, [0, 0.4, 0.27], [0.05, 0.07, 0.03]);
    // épaulières à pointes
    for (const [s, sx] of SIDES) {
      R.add('arm' + s, 'solid', SPH, P.mainD, [sx * 0.03, 0.03, 0], [0.17, 0.13, 0.17]);
      R.add('arm' + s, 'solid', CONE, P.violet, [sx * 0.12, 0.12, 0], [0.05, 0.22, 0.05], [0, 0, -sx * 1.0]);
    }
    // cape en lambeaux
    R.add('body', 'cape', CAPE, 0x1c1430, [0, 0.12, -0.04], [0.38, 0.98, 0.34]);
    // faux (manche le long de Z, relevé par wristRest) : lame courbe vers l'avant
    R.add('wristR', 'solid', CYL8, 0x3a2a55, [0, 0, 0.2], [0.035, 1.3, 0.035], [HPI, 0, 0]);
    R.add('wristR', 'solid', SPHLO, P.violet, [0, 0, -0.45], 0.05);
    R.add('wristR', 'solid', BOX, P.mainD, [0, 0, 0.86], [0.07, 0.07, 0.12]);
    const BL = [[0, 0.04, 0.9], [0, -0.1, 1.0], [0, -0.26, 1.03], [0, -0.42, 0.97], [0, -0.55, 0.85], [0, -0.63, 0.7]];
    for (let i = 0; i < BL.length - 1; i++) {
      const w = 0.075 - i * 0.008;
      R.seg('wristR', 'blade', BOX, 0xcdbcff, BL[i], BL[i + 1], 0.03, w * 2, true);
    }
    R.add('wristR', 'glow', SPHLO, P.violetL, [0, -0.3, 1.02], 0.025);
    // grimoire flottant (os 'book')
    R.bone('book', 'body', 0.62, 0.15, 0.32);
    R.add('book', 'solid', BOX, 0x4a1f8c, [0, 0, 0], [0.26, 0.32, 0.07]);
    R.add('book', 'solid', BOX, P.bone, [0, 0, 0.037], [0.22, 0.28, 0.012], null, false);
    R.add('book', 'glow', BOX, P.violetL, [0, 0.0, 0.045], [0.12, 0.14, 0.006], null, false);
    R.add('book', 'aura', SPH, P.violet, [0, 0, 0], [0.28, 0.3, 0.14]);
    R.fx((t, B) => { if (B.book) { B.book.position.y = 0.15 + Math.sin(t * 2.0) * 0.07; B.book.rotation.y = -0.5 + Math.sin(t * 1.1) * 0.25; B.book.rotation.z = Math.sin(t * 1.6) * 0.1; } });
    // flammes d'ombre autour des pieds et épaules
    R.bone('flames', 'root', 0, 0.05, 0);
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU, rr = 0.55 + (k % 2) * 0.12;
      R.add('flames', 'aura', CONE, k % 2 ? P.violet : 0x4a1f8c, [Math.cos(a) * rr, 0.22 + (k % 3) * 0.06, Math.sin(a) * rr], [0.1, 0.5 + (k % 3) * 0.14, 0.1]);
    }
    R.fx((t, B) => {
      if (!B.flames) return;
      B.flames.rotation.y = t * 0.5;
      const s = 1 + Math.sin(t * 9) * 0.1 + Math.sin(t * 5.3) * 0.08;
      B.flames.scale.set(1, s, 1);
    });
    // transformation « Souverain des Ombres » : couronne, ailes d'ombre, grande aura (masquée par défaut)
    R.bone('sov', 'body', 0, 0, 0);
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU;
      R.add('sov', 'glow', CONE, 0xd9b8ff, [Math.cos(a) * 0.3, 1.3 + (k % 2) * 0.06, Math.sin(a) * 0.3 - 0.02], [0.05, 0.22 + (k % 2) * 0.08, 0.05]);
    }
    R.add('sov', 'glow', torus(0.05), P.violetL, [0, 1.22, -0.02], [0.32, 0.32, 0.32], [HPI, 0, 0]);
    R.add('sov', 'aura', SPH, 0x5a1fc4, [0, 0.4, 0], [0.9, 1.1, 0.9]);
    R.add('sov', 'aura', torus(0.05), P.violetL, [0, 0.1, 0], [0.95, 0.95, 0.95], [HPI, 0, 0]);
    for (const [, sx] of SIDES) {
      for (let k = 0; k < 3; k++) {
        R.add('sov', 'solid', CONE, 0x1b1030, [sx * (0.5 + k * 0.28), 0.62 + k * 0.1, -0.3], [0.08, 0.7 - k * 0.12, 0.05], [0.5, 0, -sx * (1.15 + k * 0.2)]);
      }
    }
    R.fx((t, B) => { if (B.sov && B.sov.visible) { B.sov.rotation.y = Math.sin(t * 0.8) * 0.06; const s = 1 + Math.sin(t * 6) * 0.04; B.sov.scale.set(s, 1, s); } });
    const root = heroFinish(R, 'hero|Necromancien', 'Mage', { height: 2.1 }, 'wristR', 'blade', -1.45, 0, { bladeEmissive: 0x3a1a88, eyeColor: P.violetL });
    R.bones.sov.visible = false;
    root.userData.sovereign = R.bones.sov;
    root.userData.auraColor = P.violet;
    return root;
  }

  // ==================================================================
  // SERVITEURS D'OMBRE (kind 'minion') — v7 « armée des ombres »
  //  Corps noir d'encre, arêtes violettes, yeux et fentes lumineux, flammes d'ombre animées,
  //  proportions élancées (tête plus petite). Chaque type a sa silhouette et son arme.
  // ==================================================================
  const SH = { body: 0x07050d, mid: 0x100a1d, light: 0x1c1233, edge: 0x2e1c56, bone: 0xc4bce0, flame: 0x5a2ad0, flame2: 0x2a1060 };
  const SHADOW_EYES = [0xa894ff, 0x7aa6ff, 0x46c8ff, 0xb070ff, 0xe050ff, 0x70f0ff];   // tons froids : violet → bleu glacé (rang S)
  const RANK_SCALE = [0.9, 0.96, 1.02, 1.08, 1.15, 1.23];

  function minionSkeleton(R) { heroSkeleton(R); }
  function sLegs(R, o) {
    o = o || {};
    for (const [s, sx] of SIDES) {
      const b = 'leg' + s, w = o.w || 0.1;
      R.add(b, 'solid', CYL, SH.mid, [0, -0.2, 0], [w, 0.42, w]);
      R.add(b, 'solid', SPH, SH.edge, [0, -0.17, 0.05], [w + 0.03, 0.07, w]);            // genouillère
      R.add(b, 'solid', cylT(0.8), SH.light, [0, -0.36, 0.01], [w + 0.025, 0.18, w + 0.03]); // jambière
      R.add(b, 'solid', SPH, SH.body, [0, -0.53, 0.05], [w + 0.02, 0.09, w + 0.08]);
      if (o.spike) R.add(b, 'solid', CONE, SH.edge, [sx * 0.02, -0.17, 0.12], [0.03, 0.12, 0.03], [HPI, 0, 0]);
    }
  }
  function sArms(R, o) {
    o = o || {};
    for (const [s] of SIDES) {
      const b = 'arm' + s, w = o.w || 0.08;
      R.add(b, 'solid', CYL, SH.mid, [0, -0.17, 0], [w, 0.36, w]);
      R.add(b, 'solid', cylT(1.2), SH.light, [0, -0.3, 0], [w + 0.03, 0.14, w + 0.03]);     // gantelet
      R.add(b, 'solid', SPH, SH.body, [0, -0.4, 0.01], w + 0.02);
    }
  }
  function pauldrons(R, size, spikes) {
    for (const [s, sx] of SIDES) {
      R.add('arm' + s, 'solid', SPH, SH.edge, [sx * 0.03, 0.04, 0], [size, size * 0.75, size]);
      R.add('arm' + s, 'solid', SPH, SH.light, [sx * 0.05, 0.0, 0], [size * 0.85, size * 0.5, size * 0.9]);
      for (let k = 0; k < (spikes || 0); k++) R.add('arm' + s, 'solid', CONE, SH.edge, [sx * (0.06 + k * 0.05), 0.12 + k * 0.02, (k - (spikes - 1) / 2) * 0.08], [0.035, 0.18, 0.035], [0, 0, -sx * 0.8]);
    }
  }
  // yeux : deux points brûlants avec halo (ou fente unique pour les heaumes)
  function eyesPair(R, bone, y, z, gap, col, sz) {
    sz = sz || 1;
    for (const [, sx] of SIDES) {
      R.add(bone, 'glow', SPHLO, 0xffffff, [sx * gap, y, z], [0.05 * sz, 0.03 * sz, 0.02]);
      R.add(bone, 'glow', SPHLO, col, [sx * gap, y, z - 0.005], [0.075 * sz, 0.045 * sz, 0.02]);
      R.add(bone, 'aura', SPHLO, col, [sx * gap, y, z - 0.01], [0.15 * sz, 0.1 * sz, 0.04]);
    }
  }
  function eyeSlit(R, bone, y, z, w, col) {
    R.add(bone, 'glow', BOX, 0xffffff, [0, y, z], [w * 0.7, 0.022, 0.02], null, false);
    R.add(bone, 'glow', BOX, col, [0, y, z - 0.004], [w, 0.04, 0.02], null, false);
    R.add(bone, 'aura', BOX, col, [0, y, z - 0.01], [w * 1.25, 0.1, 0.04], null, false);
  }
  // flamme d'ombre animée (os dédié : elle ondule et vacille au rendu)
  let FLAME_N = 0;
  function shadowFlame(R, parent, x, y, z, size, col, n, lean) {
    const name = 'fl' + (FLAME_N++);
    R.bone(name, parent, x, y, z);
    n = n || 4;
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU, rr = size * 0.18;
      R.add(name, 'aura', CONE, k % 2 ? SH.flame : SH.flame2, [Math.cos(a) * rr, size * (0.35 + (k % 3) * 0.08), Math.sin(a) * rr], [size * 0.16, size * (0.75 + (k % 3) * 0.22), size * 0.16]);
    }
    R.add(name, 'aura', CONE, col, [0, size * 0.42, 0], [size * 0.09, size * 0.6, size * 0.09]);
    const ph = Math.random() * 10;
    R.fx((t, B) => { const b = B[name]; if (!b) return; const k = 1 + Math.sin(t * 9 + ph) * 0.14 + Math.sin(t * 23 + ph) * 0.06; b.scale.set(1 + Math.sin(t * 7 + ph) * 0.08, k, 1); b.rotation.z = (lean || 0) + Math.sin(t * 3 + ph) * 0.12; b.rotation.x = Math.sin(t * 2.3 + ph) * 0.08; });
  }
  // fumée qui traîne au sol / bas du corps
  function wisps(R, bone, y, n, r, h, color) {
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + 0.3;
      R.add(bone, 'aura', CONE, color || SH.flame2, [Math.cos(a) * r, y, Math.sin(a) * r], [0.1, h * (0.7 + (k % 3) * 0.2), 0.1], [PI, 0, 0]);
    }
  }
  // cercle runique au sol (rang B+), tourne lentement
  function groundRune(R, col, r) {
    R.bone('grune', 'root', 0, 0.03, 0);
    R.add('grune', 'aura', torus(0.025), col, [0, 0, 0], [r, r, r], [HPI, 0, 0]);
    R.add('grune', 'aura', torus(0.015), col, [0, 0, 0], [r * 0.72, r * 0.72, r * 0.72], [HPI, 0, 0]);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; R.add('grune', 'aura', BOX, col, [Math.cos(a) * r * 0.86, 0, Math.sin(a) * r * 0.86], [0.08, 0.01, 0.16], [0, -a, 0]); }
    R.fx((t, B) => { if (B.grune) B.grune.rotation.y = t * 0.6; });
  }
  // décorations de rang : E sobre → S drapé de flammes d'ombre (plus de grosse bulle)
  function rankDeco(R, ri, o) {
    o = o || {};
    const top = o.top != null ? o.top : 0.42, sh = o.shoulder != null ? o.shoulder : 0.4, col = o.eye || SHADOW_EYES[ri];
    if (ri >= 2 && !o.noCrest) shadowFlame(R, 'head', 0, top - 0.05, -0.04, 0.55 + ri * 0.05, col, 4);
    if (ri >= 3) groundRune(R, col, 0.75 + (o.wide || 0));
    if (ri >= 4) for (const [s, sx] of SIDES) shadowFlame(R, 'arm' + s, sx * 0.04, 0.12, 0, 0.5 + (ri - 4) * 0.2, col, 4, -sx * 0.25);
    if (ri >= 5) {
      R.bone('runeS', 'body', 0, sh, 0);
      R.add('runeS', 'aura', torus(0.03), col, [0, 0, 0], [0.62, 0.62, 0.62], [HPI, 0, 0]);
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; R.add('runeS', 'glow', OCTA, col, [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [0.05, 0.08, 0.05]); }
      R.fx((t, B) => { if (B.runeS) { B.runeS.rotation.y = t * 1.3; B.runeS.position.y = sh + Math.sin(t * 2) * 0.05; } });
      wisps(R, 'body', -0.3, 10, 0.34, 0.9, SH.flame);
    }
  }
  function rarityDeco(R, rarity, o) {
    o = o || {};
    if (rarity === 'rare') R.add('body', 'aura', torus(0.03), 0x6fa8ff, [0, -0.55, 0], [0.5, 0.5, 0.5], [HPI, 0, 0]);
    if (rarity === 'legendaire') {
      R.add('body', 'aura', torus(0.04), 0xffc233, [0, -0.55, 0], [0.6, 0.6, 0.6], [HPI, 0, 0]);
      R.add('body', 'glow', torus(0.02), 0xffc233, [0, 0.12, 0.0], [0.33, 0.33, 0.3], [HPI, 0, 0]);   // ceinture dorée
    }
  }

  // construit un minion : fn(R, ctx{ri, eye, rarity}) remplit le squelette et renvoie {height, scale, anim, float, baseY, head}
  function minionBuilder(id, fn) {
    return function (opts) {
      opts = opts || {};
      const ri = rankIdx(opts.rank), rarity = opts.rarity || 'commun';
      const eye = opts.eyeColor != null ? opts.eyeColor : SHADOW_EYES[ri];
      const R = new Rig();
      FLAME_N = 0;
      const info = fn(R, { ri, eye, rarity, opts }) || {};
      const asm = assemble(R, 'minion7|' + id + '|' + ri + '|' + rarity + '|' + eye, { outline: info.outline != null ? info.outline : 0.025, eyeColor: eye, auraOpacity: 0.5, transOpacity: 0.78 });
      const sc = (info.scale || 1) * RANK_SCALE[ri] * (opts.scale || 1);
      if (R.bones.wristR) R.bones.wristR.rotation.x = info.wristR || 0;
      if (R.bones.wristL) R.bones.wristL.rotation.x = info.wristL || 0;
      if (info.head && R.bones.head) R.bones.head.scale.setScalar(info.head);      // tête plus petite = silhouette élancée
      finish(R, asm, { height: info.height || 1.8, radius: info.radius || 0.5, walkSpeed: info.walkSpeed || 9, scale: sc, baseY: info.baseY || 0, float: info.float }, 'minion');
      const ud = R.root.userData;
      ud.anim = info.anim || 'humanoid';
      ud.minionId = id; ud.rank = RANK_IDS[ri]; ud.rarity = rarity;
      ud.rest.wristR = [info.wristR || 0, 0, 0]; ud.rest.wristL = [info.wristL || 0, 0, 0];
      ud.blade = null;
      if (typeof info.animate === 'function') ud.animate = info.animate(R.bones, R.root);
      return R.root;
    };
  }
  function blackHead(R) {
    R.add('head', 'solid', SPH, SH.body, [0, 0.05, 0], [0.36, 0.36, 0.36]);
    R.add('body', 'solid', CYL, SH.body, [0, 0.6, 0], [0.1, 0.12, 0.1]);
  }

  // --- soldat d'ombre : fantassin en armure, heaume à fente, épée longue, cape en lambeaux
  const buildGuerrier = minionBuilder('ombre_guerrier', (R, c) => {
    minionSkeleton(R); sLegs(R); sArms(R); blackHead(R);
    R.add('head', 'solid', cylT(0.92), SH.light, [0, 0.06, -0.01], [0.4, 0.5, 0.4]);
    R.add('head', 'solid', HEMI, SH.edge, [0, 0.3, -0.01], [0.41, 0.2, 0.41]);
    R.add('head', 'solid', BOX, SH.body, [0, 0.05, 0.33], [0.3, 0.08, 0.08], null, false);
    eyeSlit(R, 'head', 0.05, 0.38, 0.26, c.eye);
    R.add('head', 'solid', BOX, SH.edge, [0, -0.08, 0.35], [0.05, 0.16, 0.05]);      // nasal
    pauldrons(R, 0.17, 1);
    R.add('body', 'solid', cylT(0.82), SH.mid, [0, 0.27, 0], [0.3, 0.55, 0.26]);
    R.add('body', 'solid', SPH, SH.light, [0, 0.34, 0.15], [0.24, 0.2, 0.1]);
    R.add('body', 'glow', BOX, c.eye, [0, 0.32, 0.25], [0.02, 0.16, 0.01], null, false);   // sillon lumineux du plastron
    R.add('body', 'solid', cylT(0.95), SH.body, [0, -0.02, 0], [0.32, 0.15, 0.28]);
    R.add('body', 'solid', BOX, SH.light, [0, -0.18, 0.25], [0.22, 0.32, 0.03], [-0.05, 0, 0]);
    R.add('body', 'cape', CAPE, SH.body, [0, 0.08, -0.06], [0.34, 1.0, 0.3]);
    R.add('wristR', 'solid', CYL8, SH.body, [0, 0, -0.02], [0.035, 0.2, 0.035], [HPI, 0, 0]);
    R.add('wristR', 'solid', BOX, SH.edge, [0, 0, 0.1], [0.3, 0.05, 0.07]);
    R.add('wristR', 'blade', BOX, SH.light, [0, 0, 0.52], [0.085, 0.03, 0.78]);
    R.add('wristR', 'blade', CONE4, SH.light, [0, 0, 0.97], [0.042, 0.12, 0.015], [HPI, 0, 0]);
    R.add('wristR', 'glow', BOX, c.eye, [0, 0.017, 0.5], [0.016, 0.006, 0.68], null, false);
    R.add('wristR', 'aura', BOX, c.eye, [0, 0, 0.5], [0.07, 0.02, 0.74], null, false);
    wisps(R, 'body', -0.25, 7, 0.26, 0.55);
    rankDeco(R, c.ri, { eye: c.eye }); rarityDeco(R, c.rarity);
    return { height: 1.95, wristR: -0.5, scale: 1, head: 0.82 };
  });

  // --- lancier d'ombre (invocation temporaire) : lance, petit bouclier rond, corps translucide
  const buildSoldat = minionBuilder('soldat_ombre', (R, c) => {
    minionSkeleton(R); sLegs(R, { w: 0.09 }); sArms(R, { w: 0.075 }); blackHead(R);
    R.add('head', 'trans', HEMI, SH.edge, [0, 0.12, 0], [0.4, 0.36, 0.4]);
    R.add('head', 'solid', CYL, SH.light, [0, 0.12, 0], [0.42, 0.04, 0.42]);
    eyesPair(R, 'head', 0.04, 0.32, 0.12, c.eye);
    R.add('body', 'trans', cylT(0.8), SH.mid, [0, 0.27, 0], [0.27, 0.52, 0.24]);
    R.add('body', 'solid', cylT(0.95), SH.body, [0, -0.02, 0], [0.29, 0.14, 0.26]);
    R.add('wristR', 'solid', CYL8, SH.edge, [0, 0, 0.3], [0.025, 1.5, 0.025], [HPI, 0, 0]);
    R.add('wristR', 'blade', CONE4, SH.light, [0, 0, 1.12], [0.06, 0.26, 0.02], [HPI, 0, 0]);
    R.add('wristR', 'aura', CONE4, c.eye, [0, 0, 1.12], [0.1, 0.32, 0.04], [HPI, 0, 0]);
    R.add('armL', 'solid', CYL, SH.light, [0.06, -0.3, 0.15], [0.2, 0.04, 0.2], [HPI, 0, 0]);
    R.add('armL', 'glow', torus(0.08), c.eye, [0.06, -0.3, 0.18], [0.2, 0.2, 0.2]);
    wisps(R, 'body', -0.25, 8, 0.24, 0.7, SH.flame);
    return { height: 1.85, wristR: -0.15, scale: 0.95, head: 0.85 };
  });

  // --- archer d'ombre : capuche profonde (visage de néant), cape courte, arc à corde lumineuse
  const buildArcherO = minionBuilder('ombre_archer', (R, c) => {
    minionSkeleton(R); sLegs(R, { w: 0.088 }); sArms(R, { w: 0.07 }); blackHead(R);
    R.add('head', 'solid', HEMI, SH.mid, [0, 0.06, -0.03], [0.44, 0.48, 0.44], [-0.35, 0, 0]);
    R.add('head', 'solid', CONE, SH.mid, [0, 0.12, -0.38], [0.12, 0.42, 0.12], [-2.0, 0, 0]);
    R.add('head', 'solid', torus(0.06), SH.light, [0, 0.0, 0.18], [0.3, 0.32, 0.3], [0.25, 0, 0]);   // bord de capuche
    eyesPair(R, 'head', 0.03, 0.28, 0.1, c.eye, 0.85);
    R.add('body', 'solid', cylT(0.78), SH.mid, [0, 0.27, 0], [0.26, 0.54, 0.23]);
    R.add('body', 'solid', BOX, SH.light, [0, 0.3, 0.22], [0.05, 0.56, 0.03], [0, 0, 0.7], false);
    R.add('body', 'cape', CAPE, SH.body, [0, 0.2, -0.05], [0.3, 0.7, 0.26]);
    // carquois et flèches de lumière
    R.add('body', 'solid', CYL, SH.light, [-0.12, 0.33, -0.3], [0.08, 0.48, 0.08], [0.2, 0, 0.32]);
    for (let k = 0; k < 3; k++) R.add('body', 'glow', CONE4, c.eye, [-0.2 + k * 0.03, 0.62, -0.34 + k * 0.02], [0.02, 0.07, 0.02], [0.2, 0, 0.32]);
    // arc long (os du poignet gauche), corde et flèche encochée lumineuses
    R.add('wristL', 'blade', torus(0.04, 2.3), SH.edge, [0, 0, -0.3], [0.62, 0.62, 0.62], [0, -HPI, -1.15]);
    R.add('wristL', 'solid', CYL8, SH.light, [0, 0, 0], [0.04, 0.16, 0.04]);
    R.add('wristL', 'glow', BOX, c.eye, [0, 0, -0.06], [0.008, 1.08, 0.008], null, false);
    R.add('wristL', 'aura', BOX, c.eye, [0, 0, -0.06], [0.04, 1.1, 0.03], null, false);
    R.add('wristL', 'glow', BOX, c.eye, [0, 0, 0.18], [0.012, 0.012, 0.5], null, false);
    R.add('wristL', 'glow', CONE4, 0xffffff, [0, 0, 0.45], [0.03, 0.08, 0.02], [HPI, 0, 0]);
    wisps(R, 'body', -0.25, 6, 0.22, 0.55);
    rankDeco(R, c.ri, { eye: c.eye }); rarityDeco(R, c.rarity);
    return { height: 1.95, wristL: -0.1, wristR: -0.3, scale: 0.96, walkSpeed: 10, head: 0.84 };
  });

  // --- mage d'ombre : spectre flottant encapuchonné, couronne de runes, bâton à croissant
  const buildMageO = minionBuilder('ombre_mage', (R, c) => {
    minionSkeleton(R); sArms(R, { w: 0.075 }); blackHead(R);
    R.add('head', 'solid', HEMI, SH.mid, [0, 0.08, -0.04], [0.45, 0.52, 0.45], [-0.3, 0, 0]);
    R.add('head', 'solid', CONE, SH.mid, [0, 0.2, -0.4], [0.13, 0.45, 0.13], [-2.1, 0, 0]);
    eyesPair(R, 'head', 0.02, 0.28, 0.1, c.eye);
    R.bone('runes', 'head', 0, 0.48, 0);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; R.add('runes', 'glow', OCTA, c.eye, [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], [0.05, 0.09, 0.05]); R.add('runes', 'aura', OCTA, c.eye, [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], [0.1, 0.16, 0.1]); }
    R.fx((t, B) => { if (B.runes) { B.runes.rotation.y = t * 1.6; B.runes.position.y = 0.48 + Math.sin(t * 2.2) * 0.04; } });
    R.add('body', 'solid', cylT(0.75), SH.mid, [0, 0.27, 0], [0.28, 0.54, 0.25]);
    R.add('body', 'solid', ROBE, SH.mid, [0, -0.18, 0], [0.44, 0.58, 0.4]);
    R.add('body', 'glow', torus(0.02), c.eye, [0, -0.42, 0], [0.42, 0.4, 0.3], [HPI, 0, 0]);
    R.add('body', 'solid', BOX, SH.light, [0, 0.0, 0.26], [0.12, 0.7, 0.02], [-0.05, 0, 0], false);
    for (let k = 0; k < 3; k++) R.add('body', 'glow', OCTA, c.eye, [0, 0.2 - k * 0.2, 0.28], [0.025, 0.04, 0.01]);
    // bâton à croissant + orbe
    R.add('wristR', 'solid', CYL8, SH.light, [0, 0, 0.2], [0.028, 1.2, 0.028], [HPI, 0, 0]);
    R.add('wristR', 'blade', torus(0.03, 4.0), SH.edge, [0, 0, 0.86], [0.16, 0.16, 0.16], [0, HPI, 0]);
    R.add('wristR', 'glow', SPH, c.eye, [0, 0, 0.86], 0.07);
    R.add('wristR', 'aura', SPH, c.eye, [0, 0, 0.86], 0.17);
    wisps(R, 'body', -0.55, 9, 0.24, 0.75, SH.flame);
    rankDeco(R, c.ri, { top: 0.55, shoulder: 0.3, eye: c.eye, noCrest: true }); rarityDeco(R, c.rarity);
    return { height: 2.15, wristR: -1.4, anim: 'wraith', float: true, baseY: 0.35, scale: 0.95, head: 0.88 };
  });

  // --- colosse : montagne d'ombre, poings-rochers, fissures lumineuses, petite tête cornue
  const buildColosse = minionBuilder('ombre_colosse', (R, c) => {
    minionSkeleton(R);
    for (const [s] of SIDES) {
      R.add('leg' + s, 'solid', CYL, SH.mid, [0, -0.2, 0], [0.16, 0.42, 0.16]);
      R.add('leg' + s, 'solid', SPH, SH.light, [0, -0.15, 0.06], [0.18, 0.1, 0.16]);
      R.add('leg' + s, 'solid', SPH, SH.body, [0, -0.53, 0.05], [0.19, 0.11, 0.25]);
    }
    for (const [s, sx] of SIDES) {
      R.add('arm' + s, 'solid', CYL, SH.mid, [0, -0.2, 0], [0.15, 0.42, 0.15]);
      R.add('arm' + s, 'solid', SPH, SH.edge, [sx * 0.03, 0.05, 0], [0.27, 0.22, 0.27]);
      R.add('arm' + s, 'solid', ICO, SH.light, [0, -0.47, 0.03], [0.21, 0.2, 0.21]);
      for (let k = 0; k < 3; k++) R.add('arm' + s, 'solid', CONE, SH.edge, [sx * 0.03 + (k - 1) * 0.1, 0.24, 0], [0.055, 0.24, 0.055]);
      R.add('arm' + s, 'glow', BOX, c.eye, [sx * 0.05, -0.2, 0.15], [0.02, 0.3, 0.01], [0, 0, sx * 0.3], false);
    }
    R.add('head', 'solid', SPH, SH.body, [0, 0.0, 0], [0.3, 0.28, 0.3]);
    eyesPair(R, 'head', 0.03, 0.27, 0.1, c.eye, 0.9);
    for (const [, sx] of SIDES) R.add('head', 'solid', CONE, SH.edge, [sx * 0.2, 0.22, 0], [0.07, 0.32, 0.07], [0, 0, -sx * 0.55]);
    R.add('body', 'solid', CYL, SH.body, [0, 0.52, 0], [0.12, 0.1, 0.12]);
    R.add('body', 'solid', cylT(1.05), SH.mid, [0, 0.26, 0], [0.44, 0.62, 0.38]);
    R.add('body', 'solid', SPH, SH.light, [0, 0.34, 0.2], [0.32, 0.23, 0.13]);
    // fissures lumineuses sur le torse
    R.add('body', 'glow', BOX, c.eye, [0.06, 0.38, 0.32], [0.02, 0.2, 0.01], [0, 0, 0.5], false);
    R.add('body', 'glow', BOX, c.eye, [-0.08, 0.28, 0.33], [0.02, 0.16, 0.01], [0, 0, -0.6], false);
    R.add('body', 'glow', OCTA, c.eye, [0, 0.33, 0.34], [0.06, 0.09, 0.03]);
    for (let k = 0; k < 4; k++) R.add('body', 'solid', CONE, SH.edge, [(k - 1.5) * 0.14, 0.52, -0.26], [0.06, 0.26, 0.06], [-0.5, 0, 0]);
    R.add('body', 'solid', cylT(0.95), SH.body, [0, -0.04, 0], [0.45, 0.2, 0.39]);
    wisps(R, 'body', -0.16, 9, 0.38, 0.6);
    rankDeco(R, c.ri, { top: 0.36, shoulder: 0.35, eye: c.eye, wide: 0.2 }); rarityDeco(R, c.rarity);
    return { height: 1.75, scale: 1.45, anim: 'knight', walkSpeed: 7, radius: 0.55 };
  });

  // --- chevalier d'ombre : armure de plates, heaume cornu à crête de flamme, bouclier-tour, épée à deux mains
  const buildChevalier = minionBuilder('ombre_chevalier', (R, c) => {
    minionSkeleton(R); sLegs(R, { w: 0.11, spike: true }); sArms(R, { w: 0.09 }); blackHead(R);
    R.add('head', 'solid', cylT(0.95), SH.light, [0, 0.07, -0.01], [0.42, 0.56, 0.42]);
    R.add('head', 'solid', BOX, SH.body, [0, 0.07, 0.32], [0.34, 0.07, 0.1], null, false);
    eyeSlit(R, 'head', 0.07, 0.375, 0.3, c.eye);
    R.add('head', 'solid', BOX, SH.edge, [0, -0.1, 0.34], [0.26, 0.12, 0.04]);
    for (const [, sx] of SIDES) {           // cornes recourbées
      R.seg('head', 'solid', CONE, SH.edge, [sx * 0.2, 0.25, 0], [sx * 0.42, 0.42, -0.05], 0.07);
      R.seg('head', 'solid', CONE, SH.edge, [sx * 0.42, 0.42, -0.05], [sx * 0.46, 0.66, -0.08], 0.045);
    }
    shadowFlame(R, 'head', 0, 0.36, -0.06, 0.62, c.eye, 5);        // crête de flamme d'ombre
    pauldrons(R, 0.2, 2);
    R.add('body', 'solid', cylT(0.9), SH.light, [0, 0.27, 0], [0.34, 0.56, 0.3]);
    R.add('body', 'solid', SPH, SH.edge, [0, 0.33, 0.19], [0.25, 0.2, 0.11]);
    R.add('body', 'glow', OCTA, c.eye, [0, 0.35, 0.3], [0.04, 0.07, 0.02]);
    R.add('body', 'solid', cylT(0.9), SH.body, [0, -0.04, 0], [0.36, 0.2, 0.32]);
    R.add('body', 'solid', BOX, SH.mid, [0, -0.22, 0.28], [0.3, 0.48, 0.04], [-0.06, 0, 0]);
    R.add('body', 'cape', CAPE, SH.body, [0, 0.12, -0.05], [0.4, 1.1, 0.36]);
    // épée à deux mains
    R.add('wristR', 'solid', CYL8, SH.body, [0, 0, -0.04], [0.035, 0.26, 0.035], [HPI, 0, 0]);
    R.add('wristR', 'solid', BOX, SH.edge, [0, 0, 0.1], [0.4, 0.06, 0.08]);
    R.add('wristR', 'blade', BOX, SH.edge, [0, 0, 0.64], [0.13, 0.035, 1.0]);
    R.add('wristR', 'blade', CONE4, SH.edge, [0, 0, 1.24], [0.065, 0.17, 0.02], [HPI, 0, 0]);
    R.add('wristR', 'glow', BOX, c.eye, [0, 0.02, 0.62], [0.022, 0.006, 0.86], null, false);
    R.add('wristR', 'aura', BOX, c.eye, [0, 0, 0.62], [0.12, 0.03, 0.95], null, false);
    // bouclier-tour à blason lumineux
    R.add('armL', 'solid', BOX, SH.light, [0.1, -0.28, 0.2], [0.36, 0.56, 0.05]);
    R.add('armL', 'solid', BOX, SH.edge, [0.1, -0.28, 0.23], [0.3, 0.5, 0.02], null, false);
    R.add('armL', 'glow', OCTA, c.eye, [0.1, -0.24, 0.26], [0.07, 0.12, 0.02]);
    R.add('armL', 'aura', OCTA, c.eye, [0.1, -0.24, 0.27], [0.13, 0.2, 0.03]);
    wisps(R, 'body', -0.2, 8, 0.3, 0.55);
    rankDeco(R, c.ri, { top: 0.5, eye: c.eye, noCrest: true }); rarityDeco(R, c.rarity);
    return { height: 2.05, wristR: -0.45, scale: 1.07, anim: 'knight', walkSpeed: 8, head: 0.86 };
  });

  // --- bête d'ombre : loup élancé, crinière de flammes d'ombre, yeux en fente, queue de fumée
  const buildBete = minionBuilder('ombre_bete', (R, c) => {
    R.bone('legL', 'root', 0.16, 0.5, -0.38); R.bone('legR', 'root', -0.16, 0.5, -0.38);
    R.bone('body', 'root', 0, 0.55, 0);
    R.bone('head', 'body', 0, 0.16, 0.64);
    R.bone('armL', 'body', 0.16, -0.05, 0.38); R.bone('armR', 'body', -0.16, -0.05, 0.38);
    R.bone('wristL', 'armL', 0, -0.3, 0); R.bone('wristR', 'armR', 0, -0.3, 0);
    R.bone('tail', 'body', 0, 0.12, -0.58);
    for (const [s] of SIDES) {
      R.add('leg' + s, 'solid', CYL, SH.mid, [0, -0.2, 0.0], [0.085, 0.4, 0.085]);
      R.add('leg' + s, 'solid', SPH, SH.body, [0, -0.45, 0.06], [0.09, 0.06, 0.15]);
      R.add('arm' + s, 'solid', CYL, SH.mid, [0, -0.2, 0.0], [0.085, 0.42, 0.085]);
      R.add('arm' + s, 'solid', SPH, SH.body, [0, -0.45, 0.06], [0.09, 0.06, 0.15]);
      for (let k = 0; k < 3; k++) R.add('arm' + s, 'solid', CONE4, SH.bone, [(k - 1) * 0.035, -0.47, 0.19], [0.015, 0.05, 0.015], [HPI, 0, 0], false);
    }
    R.add('body', 'solid', SPH, SH.mid, [0, 0.1, 0], [0.27, 0.28, 0.64]);
    R.add('body', 'solid', SPH, SH.light, [0, 0.18, 0.2], [0.24, 0.22, 0.38]);
    R.add('head', 'solid', SPH, SH.body, [0, 0, 0], [0.22, 0.21, 0.27]);
    R.add('head', 'solid', cylT(0.6), SH.mid, [0, -0.05, 0.3], [0.13, 0.32, 0.12], [HPI, 0, 0]);   // museau long
    R.add('head', 'solid', SPH, SH.body, [0, -0.04, 0.46], [0.06, 0.05, 0.05]);
    for (const [, sx] of SIDES) {
      R.add('head', 'solid', CONE, SH.mid, [sx * 0.12, 0.24, -0.06], [0.06, 0.26, 0.05], [0, 0, -sx * 0.2]);
      R.add('head', 'glow', BOX, c.eye, [sx * 0.11, 0.05, 0.2], [0.09, 0.025, 0.02], [0, 0, sx * 0.35], false);
      R.add('head', 'aura', BOX, c.eye, [sx * 0.11, 0.05, 0.19], [0.18, 0.08, 0.03], [0, 0, sx * 0.35], false);
    }
    R.add('head', 'solid', CONE4, SH.bone, [0.05, -0.12, 0.42], [0.022, 0.07, 0.02], [PI, 0, 0], false);
    R.add('head', 'solid', CONE4, SH.bone, [-0.05, -0.12, 0.42], [0.022, 0.07, 0.02], [PI, 0, 0], false);
    // crinière de flammes d'ombre le long de l'échine
    for (let k = 0; k < 4; k++) shadowFlame(R, 'body', 0, 0.34, 0.4 - k * 0.25, 0.42 - k * 0.05, c.eye, 3, -0.5);
    R.add('tail', 'solid', CONE, SH.mid, [0, 0, -0.25], [0.08, 0.6, 0.08], [HPI + 0.5, 0, 0]);
    R.add('tail', 'aura', CONE, SH.flame, [0, 0.05, -0.42], [0.16, 0.8, 0.16], [HPI + 0.5, 0, 0]);
    R.add('tail', 'aura', CONE, c.eye, [0, 0.07, -0.5], [0.06, 0.5, 0.06], [HPI + 0.5, 0, 0]);
    wisps(R, 'body', -0.12, 6, 0.32, 0.45);
    if (c.ri >= 3) groundRune(R, c.eye, 0.85);
    if (c.ri >= 5) wisps(R, 'body', -0.05, 8, 0.4, 0.8, SH.flame);
    rarityDeco(R, c.rarity);
    R.fx((t, B) => { if (B.tail) B.tail.rotation.y = Math.sin(t * 5) * 0.4; });
    return { height: 1.2, scale: 1.05, walkSpeed: 14, radius: 0.55 };
  });

  // --- faucheur (rare) : spectre à masque d'os, chaînes, grande faux au fil lumineux
  const buildFaucheur = minionBuilder('ombre_faucheur', (R, c) => {
    minionSkeleton(R); sArms(R, { w: 0.065 }); blackHead(R);
    R.add('head', 'solid', HEMI, SH.mid, [0, 0.08, -0.03], [0.46, 0.52, 0.46], [-0.4, 0, 0]);
    R.add('head', 'solid', CONE, SH.mid, [0, 0.2, -0.44], [0.13, 0.44, 0.13], [-1.95, 0, 0]);
    R.add('head', 'solid', SPH, SH.bone, [0, 0.0, 0.2], [0.2, 0.24, 0.14]);                       // masque d'os
    R.add('head', 'solid', BOX, SH.body, [0, -0.12, 0.33], [0.12, 0.03, 0.02], null, false);
    eyesPair(R, 'head', 0.03, 0.33, 0.075, c.eye, 0.8);
    R.add('body', 'solid', cylT(0.7), SH.mid, [0, 0.3, 0], [0.25, 0.62, 0.21]);
    R.add('body', 'solid', ROBE, SH.mid, [0, -0.22, 0], [0.4, 0.7, 0.36]);
    R.add('body', 'cape', CAPE, SH.body, [0, 0.14, -0.04], [0.36, 1.15, 0.3]);
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; R.add('body', 'solid', torus(0.3), SH.edge, [Math.cos(a) * 0.3, 0.05 + Math.sin(a * 2) * 0.03, Math.sin(a) * 0.27], [0.05, 0.05, 0.05], [0, -a, HPI]); }  // chaîne
    R.add('wristR', 'solid', CYL8, SH.body, [0, 0, 0.2], [0.03, 1.35, 0.03], [HPI, 0, 0]);
    const BL = [[0, 0.04, 0.9], [0, -0.1, 1.02], [0, -0.28, 1.05], [0, -0.45, 0.99], [0, -0.58, 0.86], [0, -0.66, 0.7]];
    for (let i = 0; i < BL.length - 1; i++) {
      R.seg('wristR', 'blade', BOX, SH.light, BL[i], BL[i + 1], 0.03, (0.08 - i * 0.009) * 2, true);
      R.seg('wristR', 'glow', BOX, c.eye, [BL[i][0], BL[i][1] - 0.04, BL[i][2] + 0.05], [BL[i + 1][0], BL[i + 1][1] - 0.04, BL[i + 1][2] + 0.05], 0.012, 0.012, false);
    }
    R.add('wristR', 'aura', SPH, c.eye, [0, -0.32, 1.0], [0.12, 0.3, 0.12]);
    wisps(R, 'body', -0.6, 9, 0.2, 0.8, SH.flame);
    rankDeco(R, c.ri, { top: 0.5, shoulder: 0.3, eye: c.eye, noCrest: true });
    return { height: 2.2, wristR: -1.45, anim: 'wraith', float: true, baseY: 0.4, scale: 1.02, head: 0.9 };
  });

  // --- titan (légendaire) : géant cornu, couronne de flammes, cœur ardent, chaînes brisées
  const buildTitan = minionBuilder('ombre_titan', (R, c) => {
    minionSkeleton(R);
    const gold = 0xffc233;
    for (const [s] of SIDES) {
      R.add('leg' + s, 'solid', CYL, SH.mid, [0, -0.2, 0], [0.17, 0.42, 0.17]);
      R.add('leg' + s, 'solid', SPH, SH.body, [0, -0.53, 0.05], [0.19, 0.11, 0.26]);
    }
    for (const [s, sx] of SIDES) {
      R.add('arm' + s, 'solid', CYL, SH.mid, [0, -0.2, 0], [0.15, 0.42, 0.15]);
      R.add('arm' + s, 'solid', SPH, SH.edge, [sx * 0.03, 0.05, 0], [0.28, 0.23, 0.28]);
      R.add('arm' + s, 'solid', SPH, SH.body, [0, -0.46, 0.02], [0.19, 0.19, 0.19]);
      for (let k = 0; k < 3; k++) R.add('arm' + s, 'solid', CONE, SH.light, [sx * (0.05 + k * 0.08), 0.2 + k * 0.05, 0], [0.06, 0.3, 0.06], [0, 0, -sx * (0.3 + k * 0.3)]);
      R.add('arm' + s, 'solid', torus(0.25), SH.edge, [0, -0.3, 0], [0.17, 0.17, 0.12], [HPI, 0, 0]);      // bracelet de chaîne
      R.add('arm' + s, 'solid', torus(0.3), SH.edge, [0, -0.36, 0.15], [0.06, 0.06, 0.06], [0, HPI, 0]);
    }
    R.add('head', 'solid', SPH, SH.body, [0, 0.0, 0], [0.34, 0.32, 0.34]);
    R.add('head', 'solid', BOX, SH.light, [0, -0.1, 0.28], [0.26, 0.08, 0.1], null, false);
    eyesPair(R, 'head', 0.04, 0.3, 0.12, c.eye);
    for (const [, sx] of SIDES) {
      R.seg('head', 'solid', CONE, SH.edge, [sx * 0.2, 0.2, 0], [sx * 0.45, 0.5, -0.1], 0.1);
      R.seg('head', 'solid', CONE, SH.edge, [sx * 0.45, 0.5, -0.1], [sx * 0.4, 0.82, -0.2], 0.06);
    }
    shadowFlame(R, 'head', 0, 0.3, 0, 0.9, gold, 6);
    R.add('body', 'solid', CYL, SH.body, [0, 0.52, 0], [0.13, 0.1, 0.13]);
    R.add('body', 'solid', cylT(1.0), SH.mid, [0, 0.26, 0], [0.46, 0.64, 0.4]);
    R.add('body', 'solid', SPH, SH.light, [0, 0.34, 0.22], [0.34, 0.24, 0.13]);
    R.bone('core', 'body', 0, 0.34, 0.33);
    R.add('core', 'glow', OCTA, gold, [0, 0, 0], [0.08, 0.12, 0.05]);
    R.add('core', 'aura', SPH, gold, [0, 0, 0], [0.2, 0.22, 0.08]);
    R.fx((t, B) => { if (B.core) { const k = 1 + Math.sin(t * 4) * 0.15; B.core.scale.set(k, k, 1); } });
    R.add('body', 'solid', cylT(0.95), SH.body, [0, -0.04, 0], [0.47, 0.22, 0.41]);
    R.add('body', 'cape', CAPE, SH.body, [0, 0.12, -0.05], [0.46, 1.05, 0.4]);
    wisps(R, 'body', -0.16, 10, 0.44, 0.65, SH.flame);
    groundRune(R, gold, 1.0);
    rankDeco(R, Math.max(c.ri, 3), { top: 0.5, shoulder: 0.35, eye: c.eye, noCrest: true });
    return { height: 1.8, scale: 1.7, anim: 'knight', walkSpeed: 6, radius: 0.6 };
  });


  // --- DRAGON D'OMBRE (légendaire, volant) : la plus puissante des ombres
  //  vol permanent (ailes qui battent, ondulation de la queue), souffle d'ombre, ombre portée au sol
  const buildDragon = minionBuilder('ombre_dragon', (R, c) => {
    const FLY = 1.55, col = c.eye;
    R.bone('body', 'root', 0, 0, 0);
    R.bone('neck', 'body', 0, 0.16, 0.62);
    R.bone('head', 'neck', 0, 0.42, 0.42);
    R.bone('jaw', 'head', 0, -0.08, 0.06);
    R.bone('wingL', 'body', 0.3, 0.26, 0.18); R.bone('wingR', 'body', -0.3, 0.26, 0.18);
    R.bone('legL', 'body', 0.22, -0.2, -0.28); R.bone('legR', 'body', -0.22, -0.2, -0.28);
    R.bone('armL', 'body', 0.2, -0.16, 0.42); R.bone('armR', 'body', -0.2, -0.16, 0.42);
    R.bone('tail', 'body', 0, 0.02, -0.78); R.bone('tail2', 'tail', 0, 0, -0.62);
    // ombre portée sur le sol (le dragon vole au-dessus)
    R.bone('gshadow', 'root', 0, -FLY + 0.03, 0);
    R.add('gshadow', 'solid', CYL, 0x000000, [0, 0, 0], [1.05, 0.01, 1.5], null, false);
    // corps
    R.add('body', 'solid', SPH, SH.mid, [0, 0, 0], [0.44, 0.4, 0.88]);
    R.add('body', 'solid', SPH, SH.light, [0, -0.12, 0.2], [0.32, 0.26, 0.6]);
    for (let k = 0; k < 5; k++) R.add('body', 'solid', BOX, SH.edge, [0, -0.32, 0.45 - k * 0.22], [0.26 - k * 0.02, 0.04, 0.16]);   // plaques du ventre
    for (let k = 0; k < 6; k++) R.add('body', 'solid', CONE, SH.edge, [0, 0.38 - Math.abs(k - 1.5) * 0.02, 0.55 - k * 0.24], [0.06, 0.24 - k * 0.015, 0.1], [-0.35, 0, 0]);   // crête dorsale
    R.add('body', 'glow', BOX, col, [0, 0.1, 0.42], [0.02, 0.05, 0.4], [-0.2, 0, 0], false);       // veine lumineuse
    // cou + tête
    R.seg('neck', 'solid', CYL, SH.mid, [0, -0.05, -0.1], [0, 0.42, 0.42], 0.22);
    for (let k = 0; k < 3; k++) R.add('neck', 'solid', CONE, SH.edge, [0, 0.12 + k * 0.13, 0.04 + k * 0.13], [0.04, 0.16, 0.07], [-0.6, 0, 0]);
    R.add('head', 'solid', SPH, SH.body, [0, 0.0, 0.0], [0.24, 0.22, 0.3]);
    R.add('head', 'solid', BOX, SH.mid, [0, -0.01, 0.32], [0.24, 0.12, 0.38], [0.08, 0, 0]);       // museau
    R.add('head', 'solid', SPH, SH.light, [0, 0.06, 0.26], [0.16, 0.08, 0.26]);
    for (const [, sx] of SIDES) {
      R.seg('head', 'solid', CONE, SH.edge, [sx * 0.12, 0.12, -0.08], [sx * 0.24, 0.26, -0.42], 0.06);   // cornes balayées vers l'arrière
      R.seg('head', 'solid', CONE, SH.edge, [sx * 0.17, 0.0, -0.12], [sx * 0.3, 0.02, -0.36], 0.04);
      R.add('head', 'glow', BOX, col, [sx * 0.11, 0.08, 0.2], [0.1, 0.025, 0.02], [0, -sx * 0.35, sx * 0.25], false);
      R.add('head', 'aura', BOX, col, [sx * 0.11, 0.08, 0.19], [0.2, 0.08, 0.03], [0, -sx * 0.35, sx * 0.25], false);
      R.add('head', 'solid', CONE4, SH.bone, [sx * 0.08, -0.08, 0.46], [0.022, 0.07, 0.02], [PI, 0, 0], false);   // crocs
    }
    R.add('jaw', 'solid', BOX, SH.body, [0, -0.04, 0.3], [0.2, 0.06, 0.34], [0.05, 0, 0]);
    R.add('jaw', 'aura', SPH, col, [0, 0.03, 0.32], [0.1, 0.06, 0.22]);                      // gueule incandescente
    shadowFlame(R, 'head', 0, 0.14, -0.2, 0.45, col, 3, -0.6);
    // ailes : bras osseux + membrane + griffes, veines lumineuses
    for (const [s, sx] of SIDES) {
      const w = 'wing' + s;
      R.seg(w, 'solid', CYL, SH.edge, [0, 0, 0], [sx * 0.9, 0.12, 0.2], 0.05);
      R.seg(w, 'solid', CYL, SH.edge, [sx * 0.9, 0.12, 0.2], [sx * 1.9, 0.08, 0.3], 0.035);
      R.add(w, 'solid', CONE, SH.bone, [sx * 0.92, 0.2, 0.22], [0.035, 0.14, 0.035], [0, 0, -sx * 0.4], false);
      R.add(w, 'cape', WING, SH.body, [0, 0, 0], [sx * 1.0, 1, 1]);
      R.seg(w, 'glow', BOX, col, [sx * 0.3, 0.02, 0.05], [sx * 1.4, 0.02, -0.45], 0.012, 0.012, false);
      R.seg(w, 'glow', BOX, col, [sx * 0.9, 0.04, 0.15], [sx * 1.95, 0.02, -0.25], 0.012, 0.012, false);
      R.add(w, 'aura', CONE, SH.flame, [sx * 2.2, 0.0, 0.0], [0.12, 0.6, 0.12], [HPI, 0, 0]);       // fumée au bout de l'aile
      // pattes repliées (vol)
      R.add('leg' + s, 'solid', CYL, SH.mid, [0, -0.15, 0], [0.11, 0.32, 0.11], [0.6, 0, 0]);
      R.add('leg' + s, 'solid', SPH, SH.body, [0, -0.3, 0.15], [0.1, 0.08, 0.14]);
      R.add('arm' + s, 'solid', CYL, SH.mid, [0, -0.12, 0.04], [0.08, 0.26, 0.08], [0.9, 0, 0]);
      for (let k = 0; k < 3; k++) R.add('arm' + s, 'solid', CONE4, SH.bone, [(k - 1) * 0.04, -0.2, 0.2], [0.015, 0.06, 0.015], [HPI, 0, 0], false);
    }
    // queue en deux segments, terminée par une lame et une flamme
    R.add('tail', 'solid', CONE, SH.mid, [0, 0, -0.3], [0.2, 0.7, 0.18], [-HPI, 0, 0]);
    for (let k = 0; k < 3; k++) R.add('tail', 'solid', CONE, SH.edge, [0, 0.14, -0.1 - k * 0.2], [0.04, 0.14, 0.06], [-0.4, 0, 0]);
    R.add('tail2', 'solid', CONE, SH.mid, [0, 0, -0.32], [0.1, 0.68, 0.1], [-HPI, 0, 0]);
    R.add('tail2', 'blade', CONE4, SH.edge, [0, 0, -0.7], [0.18, 0.26, 0.03], [-HPI, 0, 0]);
    R.add('tail2', 'aura', CONE, col, [0, 0, -0.78], [0.1, 0.5, 0.1], [-HPI, 0, 0]);
    wisps(R, 'body', -0.3, 8, 0.32, 0.7, SH.flame);
    if (c.ri >= 4) { shadowFlame(R, 'body', 0, 0.32, 0.1, 0.6, col, 4, -0.3); shadowFlame(R, 'body', 0, 0.28, -0.3, 0.5, col, 4, -0.4); }
    R.fx((t, B) => {
      const f = Math.sin(t * 3.6);
      if (B.wingL) { B.wingL.rotation.z = 0.15 + f * 0.6; B.wingL.rotation.x = 0.1 + Math.sin(t * 3.6 + 0.6) * 0.12; }
      if (B.wingR) { B.wingR.rotation.z = -0.15 - f * 0.6; B.wingR.rotation.x = 0.1 + Math.sin(t * 3.6 + 0.6) * 0.12; }
      if (B.tail) B.tail.rotation.y = Math.sin(t * 1.8) * 0.25;
      if (B.tail2) { B.tail2.rotation.y = Math.sin(t * 1.8 - 0.8) * 0.4; B.tail2.rotation.x = Math.sin(t * 2.2) * 0.12; }
      if (B.body) B.body.position.y = -f * 0.08;                                   // le corps monte et descend avec les battements
      if (B.gshadow) { const k = 1 + f * 0.06; B.gshadow.scale.set(k, 1, k); }
    });
    return {
      height: 2.6, radius: 0.85, scale: 1.4, baseY: FLY, float: true, walkSpeed: 7, anim: 'wraith',
      animate: (B, root) => (clock, o) => {          // attaque : la tête plonge et la gueule s'ouvre
        const a = (o && o.attack) || 0;
        if (B.jaw) B.jaw.rotation.x = 0.1 + a * 0.6;
        if (B.neck) B.neck.rotation.x = -a * 0.35 + Math.sin(clock * 1.3) * 0.05;
        if (B.head) B.head.rotation.x = a * 0.25;
      },
    };
  });

  // --- générique (secours)
  const buildOmbre = minionBuilder('ombre', (R, c) => {
    minionSkeleton(R); sLegs(R); sArms(R); blackHead(R);
    R.add('head', 'solid', HEMI, SH.mid, [0, 0.08, -0.03], [0.42, 0.42, 0.42], [-0.3, 0, 0]);
    eyesPair(R, 'head', 0.04, 0.32, 0.12, c.eye);
    R.add('body', 'solid', cylT(0.85), SH.mid, [0, 0.27, 0], [0.3, 0.54, 0.27]);
    wisps(R, 'body', -0.2, 7, 0.28, 0.6);
    rankDeco(R, c.ri, { eye: c.eye }); rarityDeco(R, c.rarity);
    return { height: 1.8, scale: 1, head: 0.85 };
  });

  // ==================================================================
  // ENREGISTREMENT
  // ==================================================================
  const HEROES = { Assassin: buildAssassin, Archer: buildArcher, Paladin: buildPaladin, Elementaliste: buildElementaliste, Necromancien: buildNecromancien };
  const MINIONS = {
    ombre_guerrier: buildGuerrier, ombre_archer: buildArcherO, ombre_mage: buildMageO, ombre_colosse: buildColosse,
    soldat_ombre: buildSoldat, ombre_chevalier: buildChevalier, ombre_bete: buildBete, ombre_faucheur: buildFaucheur, ombre_titan: buildTitan, ombre_dragon: buildDragon, ombre: buildOmbre,
  };
  for (const id in HEROES) {
    const fn = HEROES[id];
    G.GFX.registerModel('hero', id, function (opts) {
      const root = fn(opts);
      root.userData.heroId = id;   // vraie classe ; userData.classId peut être un alias d'animation (Assassin→Voleur, Elementaliste/Necromancien→Mage)
      return root;
    });
  }
  for (const id in MINIONS) G.GFX.registerModel('minion', id, MINIONS[id]);

  G.ClassModels = { heroIds: Object.keys(HEROES), minionIds: Object.keys(MINIONS), RANK_COLORS, RANK_IDS };
})();
