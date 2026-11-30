window.G = window.G || {};
/* =====================================================================
   js/ui/unlock-reveal.js — révélation plein écran d'un cosmétique débloqué (façon Fortnite)
   · skins, auras (héros 3D qui tourne), cadres, bannières, titres
   · rayons tournants et lueur à la couleur de la rareté, carte qui tombe en tournant, éclats, fanfare
   · plusieurs déblocages = file d'attente (« 1 / 3 ») ; pendant un donjon, la révélation attend le retour au camp
   API : G.UnlockReveal.show(item | [items]) ; item = objet du catalogue G.Cosmetics ou { kind:'title', id, name, desc }
   ===================================================================== */
(() => {
  'use strict';
  const G = window.G;
  const RAR = {
    commun: { n: 'Commun', c: '#b8c0cc', c2: '#5a6474', lvl: 0 },
    rare: { n: 'Rare', c: '#3fa9ff', c2: '#0f3f8a', lvl: 1 },
    epique: { n: 'Épique', c: '#b44dff', c2: '#4a1490', lvl: 2 },
    legendaire: { n: 'Légendaire', c: '#ffb020', c2: '#8a4a00', lvl: 3 },
    mythique: { n: 'Mythique', c: '#ff3d6e', c2: '#7a0a2a', lvl: 4 },
    secret: { n: 'Secret', c: '#00ffd0', c2: '#0a5a6a', lvl: 5 },
  };
  const KIND = { skin: 'Nouveau skin', aura: 'Nouvelle aura', frame: 'Nouveau cadre', banner: 'Nouvelle bannière', title: 'Nouveau titre', shadow: 'Nouvelle ombre' };
  const queue = [];
  let open = null, stage = null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k]));
  const prof = () => (G.game && G.game.profile) || null;
  const screen = () => { try { return G.UI && G.UI.current ? G.UI.current() : null; } catch (e) { return null; } };
  const canShow = () => { const s = screen(); return s && s !== 'game' && s !== 'title' && s !== 'create' && s !== 'loading'; };

  // ------------------------------------------------------------------ styles
  function injectCSS() {
    if (document.getElementById('unlock-reveal-css')) return;
    const css = `
#unlock-reveal{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;
 --rc:#b44dff;--rc2:#4a1490;font-family:var(--ds-font-display,'Chakra Petch',sans-serif);color:#fff;user-select:none;-webkit-user-select:none;touch-action:manipulation;
 background:radial-gradient(70% 70% at 50% 45%,color-mix(in srgb,var(--rc2) 70%,#000),#020308 72%);animation:urIn .35s ease-out both}
#unlock-reveal.out{animation:urOut .3s ease-in both}
@keyframes urIn{from{opacity:0}to{opacity:1}}@keyframes urOut{to{opacity:0;transform:scale(1.04)}}
.ur-rays,.ur-rays2{position:absolute;left:50%;top:45%;width:240vmax;height:240vmax;margin:-120vmax 0 0 -120vmax;pointer-events:none;opacity:0;
 background:repeating-conic-gradient(from 0deg,color-mix(in srgb,var(--rc) 55%,transparent) 0deg 5deg,transparent 5deg 18deg);
 -webkit-mask:radial-gradient(circle,#000 0,rgba(0,0,0,.6) 18%,transparent 46%);mask:radial-gradient(circle,#000 0,rgba(0,0,0,.6) 18%,transparent 46%);
 animation:urRays 16s linear infinite,urFade .8s .25s ease-out forwards}
.ur-rays2{background:repeating-conic-gradient(from 9deg,rgba(255,255,255,.18) 0deg 2deg,transparent 2deg 24deg);animation:urRays 26s linear infinite reverse,urFade .8s .35s ease-out forwards}
@keyframes urRays{to{transform:rotate(360deg)}}@keyframes urFade{to{opacity:1}}
.ur-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,#fff,color-mix(in srgb,var(--rc) 60%,transparent) 30%,transparent 65%);opacity:0;pointer-events:none;animation:urFlash .9s .45s ease-out both}
@keyframes urFlash{0%{opacity:0}12%{opacity:1}100%{opacity:0}}
.ur-beam{position:absolute;left:50%;top:-10%;width:30vmin;height:62%;margin-left:-15vmin;pointer-events:none;opacity:0;
 background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--rc) 70%,#fff) 70%,transparent);filter:blur(8px);animation:urBeam .7s ease-out both}
@keyframes urBeam{0%{opacity:0;transform:scaleX(.2) translateY(-30%)}40%{opacity:.9}100%{opacity:0;transform:scaleX(1.4) translateY(0)}}
.ur-sparks{position:absolute;inset:0;pointer-events:none}
.ur-sparks i{position:absolute;left:50%;top:45%;width:6px;height:6px;border-radius:50%;background:var(--rc);box-shadow:0 0 10px var(--rc),0 0 3px #fff;opacity:0;animation:urSpark 1.6s ease-out forwards}
@keyframes urSpark{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.2)}}
.ur-motes i{position:absolute;bottom:-10px;width:4px;height:4px;border-radius:50%;background:color-mix(in srgb,var(--rc) 70%,#fff);opacity:.0;animation:urMote linear infinite}
@keyframes urMote{0%{opacity:0;transform:translateY(0)}15%{opacity:.8}100%{opacity:0;transform:translateY(-105vh)}}
.ur-top{position:relative;z-index:2;font-size:clamp(12px,2.2vmin + 6px,20px);font-weight:700;letter-spacing:.4em;text-transform:uppercase;color:color-mix(in srgb,var(--rc) 45%,#fff);
 text-shadow:0 0 14px var(--rc);opacity:0;animation:urTop .6s .2s ease-out forwards;margin-bottom:2vmin}
@keyframes urTop{from{opacity:0;letter-spacing:1.2em}to{opacity:1;letter-spacing:.4em}}
.ur-card{position:relative;z-index:2;width:min(46vmin,300px);aspect-ratio:3/4;border-radius:18px;perspective:900px;opacity:0;animation:urCard 1.05s .3s cubic-bezier(.2,.9,.25,1) forwards}
@keyframes urCard{0%{opacity:0;transform:translateY(-70vh) rotateY(0deg) scale(.4)}55%{opacity:1;transform:translateY(0) rotateY(540deg) scale(1.12)}75%{transform:rotateY(700deg) scale(.97)}100%{opacity:1;transform:rotateY(720deg) scale(1)}}
.ur-face{position:absolute;inset:0;border-radius:18px;overflow:hidden;
 background:radial-gradient(90% 70% at 50% 35%,color-mix(in srgb,var(--rc) 55%,#0a0d1a),color-mix(in srgb,var(--rc2) 60%,#05070f) 70%);
 box-shadow:0 0 0 3px var(--rc),0 0 0 6px rgba(0,0,0,.55),0 0 40px color-mix(in srgb,var(--rc) 70%,transparent),inset 0 0 40px rgba(0,0,0,.45)}
.ur-face::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.05) 0 2px,transparent 2px 12px);pointer-events:none}
.ur-face::after{content:'';position:absolute;top:-20%;bottom:-20%;width:45%;left:-70%;transform:skewX(-20deg);background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:urShine 1s 1.25s ease-out forwards}
@keyframes urShine{to{left:140%}}
.ur-art{position:absolute;inset:8% 6% 18%;display:flex;align-items:center;justify-content:center}
.ur-art .cos-stage{position:absolute;inset:0;width:100%;height:100%}
.ur-art .cos-stage canvas{width:100%!important;height:100%!important}
.ur-tag{position:absolute;left:0;right:0;bottom:0;padding:10px 8px 12px;text-align:center;background:linear-gradient(0deg,rgba(0,0,0,.65),transparent);
 font-weight:700;font-size:12px;letter-spacing:.3em;text-transform:uppercase;color:var(--rc);text-shadow:0 0 8px var(--rc)}
.ur-name{position:relative;z-index:2;margin-top:3vmin;font-size:clamp(22px,5vmin + 6px,46px);font-weight:700;letter-spacing:.04em;text-align:center;line-height:1.05;padding:0 16px;
 text-shadow:0 3px 0 rgba(0,0,0,.6),0 0 22px var(--rc);opacity:0;animation:urName .55s 1.15s cubic-bezier(.3,1.5,.5,1) forwards}
@keyframes urName{from{opacity:0;transform:translateY(24px) scale(.8)}to{opacity:1;transform:none}}
.ur-rar{position:relative;z-index:2;margin-top:8px;display:inline-flex;align-items:center;gap:8px;padding:5px 14px;border-radius:999px;font-weight:700;font-size:13px;letter-spacing:.25em;text-transform:uppercase;
 color:#0a0d16;background:linear-gradient(90deg,color-mix(in srgb,var(--rc) 60%,#fff),var(--rc),color-mix(in srgb,var(--rc) 60%,#fff));background-size:200% 100%;
 box-shadow:0 0 18px color-mix(in srgb,var(--rc) 70%,transparent);opacity:0;animation:urRar .4s 1.35s ease-out forwards,urShim 2.4s 1.8s linear infinite}
@keyframes urRar{from{opacity:0;transform:scale(1.8)}to{opacity:1;transform:none}}@keyframes urShim{to{background-position:-200% 0}}
.ur-sub{position:relative;z-index:2;margin-top:8px;max-width:min(80vw,460px);text-align:center;font-family:var(--ds-font-body,'Nunito',sans-serif);font-weight:700;font-size:13px;color:rgba(255,255,255,.75);opacity:0;animation:urFade .5s 1.5s forwards}
.ur-btns{position:relative;z-index:2;margin-top:3vmin;display:flex;gap:10px;opacity:0;animation:urFade .4s 1.6s forwards}
.ur-btns button{min-height:44px;padding:0 22px;border:0;border-radius:10px;font:700 14px var(--ds-font-display,sans-serif);letter-spacing:.12em;text-transform:uppercase;cursor:pointer;touch-action:manipulation}
.ur-eq{color:#0a0d16;background:linear-gradient(180deg,color-mix(in srgb,var(--rc) 50%,#fff),var(--rc));box-shadow:0 0 16px color-mix(in srgb,var(--rc) 60%,transparent)}
.ur-eq.done{opacity:.6}
.ur-ok{color:#fff;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)}
.ur-count{position:absolute;top:calc(var(--sa-t,8px) + 6px);right:calc(var(--sa-r,8px) + 10px);z-index:3;font-size:13px;letter-spacing:.15em;color:rgba(255,255,255,.6)}
.ur-skip{position:absolute;bottom:calc(var(--sa-b,8px) + 6px);left:0;right:0;z-index:2;text-align:center;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:rgba(255,255,255,.4)}
.ur-frame-big{transform:scale(1)}.ur-title{padding:14px 18px;border-radius:12px;text-align:center;font-weight:700;font-size:clamp(16px,3vmin + 6px,26px);
 background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.5));box-shadow:inset 0 0 0 2px var(--rc),0 0 24px color-mix(in srgb,var(--rc) 50%,transparent)}
.ur-title small{display:block;margin-bottom:6px;font-size:28px}
.ur-banner{width:100%;height:42%;border-radius:12px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.35),0 6px 20px rgba(0,0,0,.5)}
.ur-lv3 .ur-face{animation:urPulse 2s 1.4s ease-in-out infinite}
@keyframes urPulse{50%{box-shadow:0 0 0 3px var(--rc),0 0 0 6px rgba(0,0,0,.55),0 0 70px var(--rc),inset 0 0 40px rgba(0,0,0,.45)}}
@media (max-height:520px) and (orientation:landscape){
 #unlock-reveal{flex-direction:row;gap:5vw}
 .ur-card{width:min(52vh,230px)}
 .ur-info{display:flex;flex-direction:column;align-items:flex-start}
 .ur-info .ur-name{text-align:left;padding:0;margin-top:0}
 .ur-info .ur-sub{text-align:left}
 .ur-top{position:absolute;top:calc(var(--sa-t,8px) + 8px);left:0;right:0;text-align:center;margin:0}
}
@media (prefers-reduced-motion:reduce){#unlock-reveal *{animation-duration:.01s!important;animation-delay:0s!important}}`;
    const st = document.createElement('style'); st.id = 'unlock-reveal-css'; st.textContent = css; document.head.appendChild(st);
  }

  // ------------------------------------------------------------------ aperçu de l'objet
  function artFor(it, art) {
    const C = G.Cosmetics, p = prof();
    if ((it.kind === 'skin' || it.kind === 'aura') && C && C._stage) {
      try {
        stage = C._stage.create();
        art.appendChild(stage.el);
        const classe = it.kind === 'skin' ? it.classe : (p && p.classe) || 'Guerrier';
        const skin = it.kind === 'skin' ? it : (p ? C.skinFor(p, classe) : null);
        const aura = it.kind === 'aura' ? it : null;
        C._stage.set(stage, { classe, skin, aura });
        return;
      } catch (e) { stage = null; }
    }
    if (it.kind === 'frame' && C && C.frameHtml) {
      const sz = Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.24);
      art.innerHTML = '<div class="ur-frame-big">' + C.frameHtml(it.id, (p && G.CLASSES && G.CLASSES[p.classe] && G.CLASSES[p.classe].icon) || '⚔️', Math.max(80, Math.min(170, sz))) + '</div>';
      return;
    }
    if (it.kind === 'banner') { art.innerHTML = '<div class="ur-banner cos-banner--' + esc(it.id) + '"></div>'; return; }
    if (it.kind === 'title') { art.innerHTML = '<div class="ur-title"><small>🎖️</small>' + esc(it.name) + '</div>'; return; }
    if (it.kind === 'shadow') { art.innerHTML = '<div class="ur-title" style="font-size:15px"><small style="font-size:min(22vmin,110px);line-height:1;filter:drop-shadow(0 0 18px var(--rc))">' + esc(it.icon || '👻') + '</small>' + esc(it.name) + '</div>'; return; }
    art.innerHTML = '<div class="ur-title"><small>🎨</small>' + esc(it.name) + '</div>';
  }

  // ------------------------------------------------------------------ affichage
  function next() {
    if (open || !queue.length || !canShow()) return;
    injectCSS();
    try { G.Cosmetics && G.Cosmetics.injectCSS && G.Cosmetics.injectCSS(); } catch (e) { /* ignore */ }
    const it = queue.shift(), R = RAR[it.rarity] || RAR.epique;
    const total = queue.length + 1 + (next.shown || 0);
    next.shown = (next.shown || 0) + 1;
    const el = document.createElement('div');
    el.id = 'unlock-reveal'; el.className = 'ur-lv' + R.lvl;
    el.style.setProperty('--rc', R.c); el.style.setProperty('--rc2', R.c2);
    let sparks = '', motes = '';
    const ns = 18 + R.lvl * 8;
    for (let i = 0; i < ns; i++) { const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 38; sparks += '<i style="--dx:' + (Math.cos(a) * d).toFixed(1) + 'vmin;--dy:' + (Math.sin(a) * d).toFixed(1) + 'vmin;animation-delay:' + (0.5 + Math.random() * 0.25).toFixed(2) + 's"></i>'; }
    for (let i = 0; i < 16; i++) motes += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;animation-duration:' + (4 + Math.random() * 5).toFixed(1) + 's;animation-delay:' + (Math.random() * 5).toFixed(1) + 's"></i>';
    const sub = it.kind === 'skin' ? (((G.CLASSES && G.CLASSES[it.classe] && G.CLASSES[it.classe].name) || it.classe || '') + (it.desc ? ' · ' + it.desc : '')) : (it.desc || '');
    const canEquip = it.kind !== 'shadow' && (it.kind !== 'title' || (prof() && prof().titles && prof().titles.indexOf(it.id) >= 0));
    el.innerHTML = '<div class="ur-rays"></div><div class="ur-rays2"></div><div class="ur-motes ur-sparks">' + motes + '</div><div class="ur-beam"></div><div class="ur-flash"></div><div class="ur-sparks">' + sparks + '</div>'
      + (total > 1 ? '<div class="ur-count">' + next.shown + ' / ' + total + '</div>' : '')
      + '<div class="ur-top">' + esc(KIND[it.kind] || 'Nouveau cosmétique') + '</div>'
      + '<div class="ur-card"><div class="ur-face"><div class="ur-art"></div><div class="ur-tag">' + esc(R.n) + '</div></div></div>'
      + '<div class="ur-info"><div class="ur-name">' + esc(it.name) + '</div><div><span class="ur-rar">✦ ' + esc(R.n) + ' ✦</span></div>'
      + (sub ? '<div class="ur-sub">' + esc(sub) + '</div>' : '')
      + '<div class="ur-btns">' + (canEquip ? '<button type="button" class="ur-eq">Équiper</button>' : '') + '<button type="button" class="ur-ok">' + (queue.length ? 'Suivant' : 'Continuer') + '</button></div></div>'
      ;
    document.body.appendChild(el);
    open = { el, it, t0: performance.now() };
    artFor(it, el.querySelector('.ur-art'));
    sound(R.lvl);
    try { navigator.vibrate && navigator.vibrate(R.lvl >= 3 ? [30, 60, 30, 60, 80] : [30, 50, 40]); } catch (e) { /* ignore */ }
    const eq = el.querySelector('.ur-eq');
    if (eq) eq.addEventListener('click', (e) => {
      e.stopPropagation();
      const p = prof(); if (!p || !G.Cosmetics) return;
      const res = G.Cosmetics.equip(p, it.kind, it.id);
      if (res && res.ok) { eq.textContent = 'Équipé ✓'; eq.classList.add('done'); try { G.sfx && G.sfx.play('upgrade'); } catch (_) { /* ignore */ } try { G.UI && G.UI.refreshCamp && G.UI.refreshCamp(); } catch (_) { /* ignore */ } }
    });
    el.querySelector('.ur-ok').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  }
  function close() {
    if (!open) return;
    const { el } = open;
    if (performance.now() - open.t0 < 700) return;      // pas de fermeture accidentelle pendant l'arrivée de la carte
    open = null;
    try { G.sfx && G.sfx.play('click'); } catch (e) { /* ignore */ }
    el.classList.add('out');
    const st = stage; stage = null;
    setTimeout(() => {
      try { if (st && G.Cosmetics && G.Cosmetics._stage) G.Cosmetics._stage.destroy(st); } catch (e) { /* ignore */ }
      el.remove();
      if (queue.length) next(); else next.shown = 0;
    }, 300);
  }
  function sound(lvl) {
    try {
      if (G.sfx && G.sfx.play) { G.sfx.play('revealWhoosh'); setTimeout(() => G.sfx.play(lvl >= 3 ? 'revealEpic' : 'reveal'), 520); }
    } catch (e) { /* ignore */ }
  }
  function show(items) {
    const list = (Array.isArray(items) ? items : [items]).filter(Boolean);
    list.forEach((it) => { if (!queue.some((q) => q.kind === it.kind && q.id === it.id)) queue.push(it); });
    queue.sort((a, b) => ((RAR[a.rarity] || RAR.epique).lvl - (RAR[b.rarity] || RAR.epique).lvl));     // la plus rare en dernier, comme un final
    setTimeout(next, 250);
  }
  function boot() {
    if (G.bus && G.bus.on) G.bus.on('screen', () => setTimeout(next, 600));
    setInterval(() => { if (!open && queue.length) next(); }, 1500);
    document.addEventListener('keydown', (e) => { if (open && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) { e.preventDefault(); e.stopPropagation(); close(); } }, true);
  }
  G.UnlockReveal = { show, RAR, get pending() { return queue.length; }, close };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
