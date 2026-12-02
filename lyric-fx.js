/*
  Lyric FX: visual effects that fire when a particular word finishes being typed.
  The word -> effect map lives in index.html (SONG.fx), so it is easy to change.
  Effects: rain, tear, fall, spot, shutter, crack, blink, ring, twist, bloom, impact, run, confetti, ash, echo
*/
(() => {
  "use strict";
  const S = window.SONG || {};
  const E = window.LyricEngine;
  if (!E || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const MAP = Object.assign({}, S.fx || {});
  const MONO = '"JetBrains Mono", Consolas, "Courier New", monospace';
  const R = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const env = (p, a = .15, b = .25) => clamp(Math.min(p / a, (1 - p) / b));   // fade in / out envelope
  const ease = p => p * p * (3 - 2 * p);

  // ---------- overlay canvas (sits under the flash / vignette / grain) ----------
  const cv = document.createElement("canvas");
  cv.id = "fx";
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none";
  const flashEl = document.getElementById("flash");
  flashEl.parentNode.insertBefore(cv, flashEl);
  const g = cv.getContext("2d");
  let W = 0, H = 0;
  function size() {
    const d = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * d; cv.height = H * d;
    g.setTransform(d, 0, 0, d, 0, 0);
  }
  addEventListener("resize", size); size();
  const focal = () => [W * .42, H * .5];

  // ---------- the effects ----------
  // each factory returns { life (seconds), draw(e, dt), end?() }; e = { t, p (0..1), I (intensity), word }
  const F = {

    // "cry": rain streaks, drops sliding down the glass, ripples at the bottom
    rain: I => {
      const streaks = [], drops = [], rip = []; let sa = 0, da = 0, ra = 0;
      return { life: 5.5, draw(e, dt) {
        const ev = env(e.p, .08, .3);
        sa += dt * 120 * I * ev; while (sa >= 1) { sa--; streaks.push({ x: R(-.1 * W, 1.1 * W), y: -40, v: R(1100, 1700), l: R(30, 80), a: R(.12, .3) }); }
        da += dt * 1.5 * I * ev; while (da >= 1) { da--; drops.push({ x: R(.05 * W, .95 * W), y: R(.05 * H, .5 * H), r: R(2, 4.2), ph: R(0, 7), age: 0, tr: [] }); }
        ra += dt * 7 * I * ev; while (ra >= 1) { ra--; rip.push({ x: R(0, W), y: R(.72 * H, .99 * H), age: 0 }); }
        g.lineCap = "round";
        for (let i = streaks.length - 1; i >= 0; i--) {
          const s = streaks[i]; s.y += s.v * dt; s.x -= s.v * .14 * dt;
          if (s.y > H + 60) { streaks.splice(i, 1); continue; }
          g.strokeStyle = `rgba(225,228,238,${(s.a * ev).toFixed(3)})`; g.lineWidth = 1.1;
          g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + s.l * .14, s.y - s.l); g.stroke();
        }
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i]; d.age += dt;
          d.y += 70 * Math.max(0, Math.sin(d.age * 2.3 + d.ph)) * dt;
          d.tr.push([d.x, d.y]); if (d.tr.length > 36) d.tr.shift();
          if (d.y > H + 10 || d.age > 5) { drops.splice(i, 1); continue; }
          const a = Math.min(1, d.age / .6) * ev;
          g.strokeStyle = `rgba(220,225,235,${(.13 * a).toFixed(3)})`; g.lineWidth = d.r * .5;
          g.beginPath(); d.tr.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
          const gr = g.createRadialGradient(d.x - d.r * .3, d.y - d.r * .3, 0, d.x, d.y, d.r * 1.4);
          gr.addColorStop(0, `rgba(255,255,255,${(.8 * a).toFixed(3)})`); gr.addColorStop(1, `rgba(170,178,196,${(.15 * a).toFixed(3)})`);
          g.fillStyle = gr; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.283); g.fill();
        }
        g.lineWidth = 1;
        for (let i = rip.length - 1; i >= 0; i--) {
          const r = rip[i]; r.age += dt;
          if (r.age > .9) { rip.splice(i, 1); continue; }
          g.strokeStyle = `rgba(225,228,238,${(.35 * (1 - r.age / .9) * ev).toFixed(3)})`;
          g.beginPath(); g.ellipse(r.x, r.y, r.age * 70, r.age * 20, 0, 0, 6.283); g.stroke();
        }
      } };
    },

    // "lies": the signal tears (horizontal slices) + a sliced line
    tear: I => ({ life: .75, start() { E.hit(.35, { slice: true, red: .5, blur: 2 }); },
      draw(e) {
        const n = Math.round(3 + 5 * I * (1 - e.p));
        for (let i = 0; i < n; i++) {
          const y = R(0, H), h = R(2, 34);
          g.fillStyle = `rgba(255,255,255,${R(.04, .2) * (1 - e.p)})`; g.fillRect(0, y, W, h);
        }
        for (let i = 0; i < 2; i++) { g.fillStyle = `rgba(255,255,255,${R(.3, .7) * (1 - e.p)})`; g.fillRect(0, R(0, H), W, 1.5); }
        if (Math.random() < .35) { g.fillStyle = `rgba(255,255,255,${.06 * (1 - e.p)})`; g.fillRect(0, 0, W, H); }
      } }),

    // "fell": the whole scene drops, with vertical speed lines
    fall: I => {
      const lines = Array.from({ length: 26 }, () => ({ x: R(0, W), y: R(-.3 * H, .6 * H), l: R(120, 420), a: R(.08, .22) }));
      return { life: 1.1, start() { E.hit(.5, { zoom: .03, blur: 4 }); }, end() { E.set({ y: 0 }); },
        draw(e) {
          const p = e.p, y = p < .16 ? 5.5 * (p / .16) ** 2 : 5.5 * (1 - (p - .16) / .84) ** 2;
          E.set({ y: y * I });
          const fade = 1 - p;
          lines.forEach(l => { l.y += 2400 / 60; g.fillStyle = `rgba(235,238,245,${l.a * fade})`; g.fillRect(l.x, l.y, 1.2, l.l); });
        } };
    },

    // "alone": darkness closes in until only a small circle of light is left
    spot: I => ({ life: 3.4, draw(e) {
      const a = Math.pow(Math.sin(Math.PI * e.p), .7) * .92 * I, [fx, fy] = focal();
      const ir = (.55 - .4 * clamp(a / .9)) * Math.min(W, H);
      const gr = g.createRadialGradient(fx, fy, ir, fx, fy, ir * 2.6);
      gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(0,0,0,${a.toFixed(3)})`);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    } }),

    // "over": a CRT shutter snaps shut to a bright line and opens again
    shutter: I => ({ life: .95, draw(e) {
      const p = e.p, cl = p < .4 ? ease(p / .4) : p < .55 ? 1 : 1 - ease((p - .55) / .45), bar = H * .5 * .8 * cl * I;
      g.fillStyle = "rgba(0,0,0,.96)"; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
      const a = clamp(cl * 1.4) * (p > .55 ? 1 - (p - .55) / .45 : 1);
      g.save(); g.shadowColor = "rgba(255,255,255,.9)"; g.shadowBlur = 18;
      g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(W * (.5 - .5 * (1 - .6 * cl)), H / 2 - 1.5, W * (1 - .6 * cl), 3); g.restore();
    } }),

    // "agony": the screen cracks like glass, with a white flash
    crack: (I) => {
      const polys = [], [fx, fy] = focal(), ox = fx + R(-.18, .18) * W, oy = fy + R(-.2, .2) * H, SP = 3200;
      function branch(x, y, ang, len, depth, t0) {
        if (len < 24) return;
        const pts = [{ x, y, t: t0 }]; let d = 0, t = t0;
        while (d < len) {
          const st = R(12, 30); ang += R(-.45, .45); x += Math.cos(ang) * st; y += Math.sin(ang) * st; d += st; t += st / SP;
          pts.push({ x, y, t });
          if (depth < 3 && Math.random() < .09 * I) branch(x, y, ang + R(.5, 1.2) * (Math.random() < .5 ? 1 : -1), len * R(.3, .6) - d * .2, depth + 1, t);
          if (x < -50 || x > W + 50 || y < -50 || y > H + 50) break;
        }
        polys.push({ pts, depth });
      }
      const n = Math.round(5 + 4 * I);
      for (let i = 0; i < n; i++) branch(ox, oy, R(0, 6.283), R(.25, .6) * Math.max(W, H), 0, 0);
      return { life: 1.9, start() { E.hit(.9 * I, { zoom: .045, red: .8, blur: 5, slice: true }); },
        draw(e) {
          if (e.p < .1) { g.fillStyle = `rgba(255,255,255,${(.45 * (1 - e.p / .1)).toFixed(3)})`; g.fillRect(0, 0, W, H); }
          const fade = e.p < .5 ? 1 : 1 - (e.p - .5) / .5;
          g.save(); g.lineJoin = "round"; g.lineCap = "round";
          g.shadowColor = "rgba(255,255,255,.8)"; g.shadowBlur = 9;
          for (const pl of polys) {
            const P = pl.pts; if (P[0].t > e.t) continue;
            g.strokeStyle = `rgba(255,255,255,${(fade * (pl.depth ? .7 : .95)).toFixed(3)})`;
            g.lineWidth = pl.depth ? 1.1 : 2.2 - pl.depth * .3;
            g.beginPath(); g.moveTo(P[0].x, P[0].y);
            for (let k = 1; k < P.length; k++) {
              if (P[k].t <= e.t) g.lineTo(P[k].x, P[k].y);
              else { const f = (e.t - P[k - 1].t) / (P[k].t - P[k - 1].t); g.lineTo(P[k - 1].x + (P[k].x - P[k - 1].x) * f, P[k - 1].y + (P[k].y - P[k - 1].y) * f); break; }
            }
            g.stroke();
          }
          g.restore();
        } };
    },

    // "sleep": heavy eyelids close, get sleepier every time, with drifting z's
    blink: (I, word, n) => {
      const depth = Math.min(.5 + .08 * n, .86), life = Math.min(2 + .25 * n, 3.4), zs = []; let za = 0;
      return { life, draw(e, dt) {
        const p = e.p, cl = p < .35 ? ease(p / .35) : p < .65 ? 1 : 1 - ease((p - .65) / .35), h = H * .5 * depth * cl, soft = 90;
        let gr = g.createLinearGradient(0, h - soft, 0, h);
        gr.addColorStop(0, "rgba(0,0,0,.97)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = "rgba(0,0,0,.97)"; g.fillRect(0, 0, W, Math.max(0, h - soft));
        g.fillStyle = gr; g.fillRect(0, Math.max(0, h - soft), W, Math.min(soft, h));
        gr = g.createLinearGradient(0, H - h, 0, H - h + soft);
        gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.97)");
        g.fillStyle = gr; g.fillRect(0, H - h, W, soft);
        g.fillStyle = "rgba(0,0,0,.97)"; g.fillRect(0, H - h + soft, W, h);
        if (n >= 2 && cl > .5) {
          za += dt * (1 + n * .3); while (za >= 1) { za--; zs.push({ x: W * R(.45, .6), y: H * .5, s: R(18, 30), a: 0, age: 0, sw: R(0, 6) }); }
          g.textAlign = "center";
          for (let i = zs.length - 1; i >= 0; i--) {
            const z = zs[i]; z.age += dt; z.y -= 40 * dt; z.x += Math.sin(z.age * 2 + z.sw) * 18 * dt;
            if (z.age > 2.2) { zs.splice(i, 1); continue; }
            g.font = `600 ${z.s}px ${MONO}`; g.fillStyle = `rgba(235,235,242,${(.55 * Math.sin(Math.PI * z.age / 2.2)).toFixed(3)})`;
            g.fillText(i % 2 ? "z" : "Z", z.x, z.y);
          }
        }
      } };
    },

    // "phone": a ringing sonar, buzzing, and a call that never gets picked up
    ring: I => ({ life: 3.4,
      start() { [0, 120, 520, 640].forEach(ms => setTimeout(() => E.hit(.3, { zoom: .014 }), ms)); },
      draw(e) {
        const ev = env(e.p, .05, .2), cx = W * .5, cy = H * .4;
        g.lineWidth = 2;
        for (let k = 0; k < 5; k++) {
          const age = e.t - k * .55; if (age < 0 || age > 2.2) continue;
          g.strokeStyle = `rgba(235,238,245,${(.5 * Math.pow(1 - age / 2.2, 2)).toFixed(3)})`;
          g.beginPath(); g.arc(cx, cy, 12 + age * 340, 0, 6.283); g.stroke();
        }
        g.textAlign = "center"; g.font = `600 ${Math.max(13, W * .012)}px ${MONO}`;
        const msg = e.p > .8 ? "no answer" : "calling" + ".".repeat(1 + Math.floor(e.t * 2.5) % 3);
        g.fillStyle = `rgba(235,238,245,${(.8 * ev).toFixed(3)})`; g.fillText(msg, cx, H * .26);
      } }),

    // "twisted": the frame rolls and wobbles back
    twist: I => ({ life: 2.3, end() { E.set({ roll: 0 }); },
      draw(e) { E.set({ roll: 9 * I * Math.exp(-3 * e.p) * Math.sin(e.p * 15) }); } }),

    // "love" / "baby" / "lovesick": a soft white bloom, floating light, hearts
    bloom: (I, word) => {
      const ps = Array.from({ length: 12 }, () => ({ x: R(.2, .8) * W, y: R(.5, 1) * H, r: R(3, 9), v: R(18, 50), sw: R(0, 6) }));
      return { life: 2.8, start() { E.burstHearts(word === "love" ? 6 : word === "lovesick" ? 4 : 3); },
        draw(e) {
          const ev = Math.sin(Math.PI * e.p), [fx, fy] = focal(), r = Math.min(W, H) * (.25 + .45 * ev);
          g.save(); g.globalCompositeOperation = "lighter";
          const gr = g.createRadialGradient(fx, fy, 0, fx, fy, r);
          gr.addColorStop(0, `rgba(255,255,255,${(.2 * ev).toFixed(3)})`); gr.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = gr; g.fillRect(0, 0, W, H);
          ps.forEach(p => {
            p.y -= p.v / 60; const x = p.x + Math.sin(e.t * 1.4 + p.sw) * 20;
            const q = g.createRadialGradient(x, p.y, 0, x, p.y, p.r * 2.2);
            q.addColorStop(0, `rgba(255,255,255,${(.5 * ev).toFixed(3)})`); q.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = q; g.beginPath(); g.arc(x, p.y, p.r * 2.2, 0, 6.283); g.fill();
          });
          g.restore();
        } };
    },

    // "hit": a shockwave with a hard cut
    impact: I => ({ life: 1.0, start() { E.hit(1, { zoom: .06, red: .9, blur: 8, slice: true }); },
      draw(e) {
        const [fx, fy] = focal(), q = 1 - e.p;
        g.strokeStyle = `rgba(255,255,255,${(.55 * q).toFixed(3)})`; g.lineWidth = 22 * q;
        g.beginPath(); g.arc(fx, fy, ease(e.p) * Math.max(W, H) * .9, 0, 6.283); g.stroke();
        if (e.p < .2) { g.fillStyle = `rgba(255,255,255,${(.35 * (1 - e.p / .2)).toFixed(3)})`; g.fillRect(0, 0, W, H); }
      } }),

    // "run": speed streaks tear across the screen
    run: I => {
      const ls = Array.from({ length: 70 }, () => ({ x: R(0, W * 1.2), y: R(0, H), l: R(140, 520), v: R(2600, 4800), a: R(.12, .35) }));
      return { life: 1.4, start() { E.hit(.2, { zoom: .02 }); },
        draw(e, dt) { const ev = env(e.p, .1, .4);
          ls.forEach(l => { l.x -= l.v * dt; if (l.x + l.l < 0) l.x = W + R(0, 300); g.fillStyle = `rgba(235,238,245,${(l.a * ev).toFixed(3)})`; g.fillRect(l.x, l.y, l.l, 1.2); });
        } };
    },

    // "fun": a sad little confetti, hollow and gray
    confetti: I => {
      const cs = Array.from({ length: 46 }, () => ({ x: R(0, W), y: R(-.7 * H, 0), vy: R(120, 260), sw: R(0, 6), w: R(7, 15), h: R(4, 9), rot: R(0, 6.28), vr: R(-4, 4), g: Math.round(R(150, 225)) }));
      return { life: 4.2, draw(e, dt) { const ev = env(e.p, .05, .25);
        cs.forEach(c => { c.y += c.vy * dt; c.rot += c.vr * dt; const x = c.x + Math.sin(e.t * 1.7 + c.sw) * 40;
          g.save(); g.translate(x, c.y); g.rotate(c.rot); g.strokeStyle = `rgba(${c.g},${c.g},${c.g + 6},${(.65 * ev).toFixed(3)})`; g.lineWidth = 1.2; g.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h); g.restore(); });
      } };
    },

    // "hopeless": ash drifting slowly down
    ash: I => {
      const as = Array.from({ length: 90 }, () => ({ x: R(0, W), y: R(-.2 * H, H), v: R(26, 70), r: R(.8, 2.6), sw: R(0, 6), a: R(.2, .5) }));
      return { life: 5.2, draw(e, dt) { const ev = env(e.p, .15, .35);
        as.forEach(a => { a.y += a.v * dt; if (a.y > H + 4) a.y = -4; const x = a.x + Math.sin(e.t * .9 + a.sw) * 26;
          g.fillStyle = `rgba(215,218,226,${(a.a * ev).toFixed(3)})`; g.beginPath(); g.arc(x, a.y, a.r, 0, 6.283); g.fill(); });
      } };
    },

    // "another": the word echoes outward in outline
    echo: (I, word) => ({ life: 2.3, draw(e) {
      const ev = Math.sin(Math.PI * e.p), txt = String(word).toUpperCase(), fs = Math.min(W * .15, 210);
      g.save(); g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 1.5; g.font = `800 ${fs}px ${MONO}`;
      for (let i = 4; i >= 0; i--) {
        g.strokeStyle = `rgba(235,238,245,${(.28 * ev * (1 - i * .19)).toFixed(3)})`;
        g.save(); g.translate(W * .5 + i * (30 + e.t * 22), H * .46); g.scale(1 + i * .07, 1 + i * .07); g.strokeText(txt, 0, 0); g.restore();
      }
      g.restore();
    } }),
  };

  // ---------- scheduling ----------
  const COOL = { crack: .6, rain: 4, spot: 3.2, shutter: 1.2, blink: 1.6, ring: 3.6, twist: 2.4, bloom: 2.2, confetti: 4, ash: 5, echo: 2.4, tear: .9 };
  const lastAt = {}, count = {};
  let act = [], dirty = false;

  function start(type, word) {
    const now = performance.now();
    if (now - (lastAt[type] || -1e9) < (COOL[type] ?? 1.5) * 1000) return;
    lastAt[type] = now; count[type] = (count[type] || 0) + 1;
    const I = Math.min(1, .55 + .1 * count[type]);
    const fx = F[type](I, word, count[type]);
    if (act.length >= 5) act.shift().end?.();
    act.push({ ...fx, t: 0, p: 0, I, word });
    fx.start && fx.start();
    dirty = true;
  }

  let prev = performance.now();
  function loop(now) {
    const dt = Math.min(.1, (now - prev) / 1000); prev = now;
    if (act.length || dirty) {
      g.clearRect(0, 0, W, H); dirty = false;
      for (let i = act.length - 1; i >= 0; i--) {
        const e = act[i]; e.t += dt; e.p = e.t / e.life;
        if (e.p >= 1) { e.end && e.end(); act.splice(i, 1); continue; }
        g.save(); e.draw(e, dt); g.restore();
      }
      if (act.length) dirty = true;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  window.LyricFX = {
    word(w) { const t = MAP[w]; if (t && F[t]) start(t, w); },
    line(text) {
      // a new section (blank line) lets the "sleepiness" ease off a little
      if (!/[a-z0-9]/i.test(text || "")) count.blink = Math.floor((count.blink || 0) / 2);
    },
    play(type, word) { if (F[type]) start(type, word || type); },
    reset() { act.forEach(e => e.end && e.end()); act = []; dirty = true; E.set({ roll: 0, y: 0 }); for (const k in count) delete count[k]; },
  };
})();
