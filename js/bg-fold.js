/* =====================================================================
   HERO BACKGROUND — "Glass Fold" (redesign, 2026-12-01; Musa's pick)
   A WebGL shader of glass panes folded over each other, behind the studio light, in the hero only.

   Ported from GradFlow by Meer Bahadin — https://github.com/meerbahadin/gradflow
   (src/core/shader.ts → foldGradient, gradient type 15; src/core/renderer.ts → the one-triangle
   WebGL setup). GradFlow is MIT-licensed (its package.json and README; the repository has no
   separate LICENSE file):
     MIT License — Copyright (c) Meer Bahadin. Permission is hereby granted, free of charge, to any
     person obtaining a copy of this software and associated documentation files (the "Software"),
     to deal in the Software without restriction, including without limitation the rights to use,
     copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
     permit persons to whom the Software is furnished to do so, subject to the following conditions:
     The above copyright notice and this permission notice shall be included in all copies or
     substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
     KIND, EXPRESS OR IMPLIED.
   Changes: only the fold pattern is kept (no type switching, pointer lens or transitions); plain
   JavaScript, no npm / React.

   Behaviour:
   - colours from the tokens (--fold-c1 / --fold-c2 / --fold-c3, re-read when the theme changes);
     noise 0.12, scale 1, speed 0.4 (GradFlow's example uses 0.5; 0.25 read as standing still, NEXT_MESSAGE_15 §9);
   - half-resolution canvas (device pixel ratio ignored), at most 30 frames a second; paused when
     the hero is off-screen or the tab is hidden;
   - it keeps moving for a reader who does not touch the mouse (the 8 s idle freeze of NEXT_MESSAGE_13 is gone,
     §9; measured: the main thread stays well under 20 % busy at the hero);
   - prefers-reduced-motion, Save-Data or <= 4 CPU cores → one still frame; no WebGL, or WebGL without a graphics
     card (drawn by the CPU: 1.5 s of blocked page, NEXT_MESSAGE_19) → nothing (just the studio light);
   - it starts after the page has loaded, when the browser is idle;
   - it appears only together with the light's switch-on (css/ui.css: .hero-fold), never before;
   - test switch: ?bg=none turns it off.
   ===================================================================== */
(function () {
  'use strict';
  const box = document.querySelector('.hero-fold');
  if (!box) return;
  if (/[?&]bg=none(&|$)/.test(location.search)) { box.remove(); return; }
  const idle = () => (window.requestIdleCallback || (f => setTimeout(f, 1)))(start, { timeout: 1000 });
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });

  function start() {

  const SPEED = 0.4, SCALE = 1, NOISE = 0.12, RES = 0.5, FRAME_MS = 1000 / 30;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData) || (navigator.hardwareConcurrency || 8) <= 4;

  const VERTEX = `
    attribute vec2 position;
    varying vec2 vUv;
    void main() {
      vUv = position * 0.5 + 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }`;
  const FRAGMENT = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif
    uniform float u_time;
    uniform vec3 u_color1;
    uniform vec3 u_color2;
    uniform vec3 u_color3;
    uniform float u_scale;
    uniform float u_noise;
    uniform vec2 u_resolution;
    varying vec2 vUv;

    float noise(vec2 st) { return fract(sin(dot(st, vec2(12.9898, 78.233))) * 43758.5453); }
    mat2 Rot(float a) { float s = sin(a); float c = cos(a); return mat2(c, -s, s, c); }
    vec2 centered(vec2 uv) { vec2 p = uv - 0.5; p.x *= u_resolution.x / max(u_resolution.y, 1.0); return p; }

    // panes of glass folded over each other. Each pane has one creased edge that catches the light
    // and thins out to nothing behind it; panes screen over one another, so overlaps get brighter
    vec3 foldGradient(vec2 uv, float time) {
      vec2 q = Rot(0.6) * centered(uv) * 2.0 * u_scale;
      float t = time * 0.6;
      float pixel = 2.0 * u_scale / max(u_resolution.y, 1.0);
      vec3 color = mix(u_color2, u_color2 * 0.45, clamp(length(centered(uv)) * 1.3, 0.0, 1.0));
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float bend = mod(fi, 2.0) * 2.0 - 1.0;
        float crease = (fi - 2.5) * 0.4
                     + 0.26 * sin(q.x * (1.05 + 0.12 * fi) + fi * 1.9 + t * (0.25 + 0.05 * fi))
                     + 0.1 * bend * q.x * q.x;
        float s = q.y - crease;
        float pane = smoothstep(-pixel, pixel, s);
        float back = max(s, 0.0);
        float body = exp(-back * 1.7);
        float fresnel = exp(-back * 8.0);
        float rim = exp(-back * 80.0);
        float inner = exp(-pow((back - 0.045) / 0.014, 2.0));
        float bloom = exp(-abs(s) * 20.0);
        vec3 tint = mix(u_color1, u_color3, clamp(fresnel * 0.6 + 0.08 + 0.14 * sin(fi * 2.1 + q.x * 0.8 + t * 0.2), 0.0, 1.0));
        vec3 light = tint * pane * (body * 0.42 + fresnel * 0.4)
                   + u_color3 * (pane * (rim * 0.6 + inner * 0.12) + bloom * 0.1);
        color += light * (1.0 - color);   // screen blend
      }
      return clamp(color, 0.0, 1.0);
    }

    void main() {
      vec3 color = foldGradient(vUv, u_time);
      if (u_noise > 0.001) {
        float grain = noise(vUv * 200.0 + u_time * 0.1);
        color *= (1.0 - u_noise * 0.4 + u_noise * grain * 0.4);
      }
      gl_FragColor = vec4(color, 1.0);
    }`;

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) { box.remove(); return; }   // no WebGL: just the studio light
  box.appendChild(canvas);

  let program = null, loc = null;
  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
    return sh;
  }
  function setup() {
    const vs = compile(gl.VERTEX_SHADER, VERTEX), fs = compile(gl.FRAGMENT_SHADER, FRAGMENT), p = gl.createProgram();
    if (!vs || !fs || !p) return false;
    gl.attachShader(p, vs); gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'position');
    gl.linkProgram(p);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl.deleteProgram(p); return false; }
    // one triangle that overshoots the viewport covers it without the seam of a two-triangle quad
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(p);
    program = p;
    loc = {};
    ['u_time', 'u_color1', 'u_color2', 'u_color3', 'u_scale', 'u_noise', 'u_resolution'].forEach(n => { loc[n] = gl.getUniformLocation(p, n); });
    return true;
  }
  if (!setup()) { box.remove(); return; }

  // colours from the tokens ("#3d5fd6" → [r, g, b] 0–1)
  let colors = null;
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const hex = v => { const m = /#([0-9a-f]{6})/i.exec(v || ''); const n = m ? parseInt(m[1], 16) : 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
    colors = ['--fold-c1', '--fold-c2', '--fold-c3'].map(k => hex(cs.getPropertyValue(k)));
  }
  readColors();
  new MutationObserver(() => { readColors(); if (!running) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // the box covers the page from the top down to just below the hero (the mask fades it out)
  let cssW = 1, cssH = 1;
  function size() {
    const hero = document.querySelector('.h-hero');
    const bottom = hero ? hero.getBoundingClientRect().bottom + scrollY : innerHeight;
    box.style.height = Math.round(bottom + 80) + 'px';
    cssW = box.clientWidth; cssH = box.clientHeight;
    canvas.width = Math.max(1, Math.round(cssW * RES));
    canvas.height = Math.max(1, Math.round(cssH * RES));
  }

  let time = 6.0;   // starting a little into the pattern: the panes are already crossing
  function draw() {
    if (!program) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(loc.u_time, time);
    gl.uniform3fv(loc.u_color1, colors[0]);
    gl.uniform3fv(loc.u_color2, colors[1]);
    gl.uniform3fv(loc.u_color3, colors[2]);
    gl.uniform1f(loc.u_scale, SCALE);
    gl.uniform1f(loc.u_noise, NOISE);
    gl.uniform2f(loc.u_resolution, cssW, cssH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!box.classList.contains('is-ready')) box.classList.add('is-ready');
  }

  // the loop: ≤ 30 fps, only while the hero is on screen and the tab is visible
  let running = false, visible = true, last = 0, raf = 0;
  function tick(now) {
    raf = 0;
    if (!running) return;
    if (now - last >= FRAME_MS) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      time += SPEED * dt;   // GradFlow's u_time = the integral of speed over time
      draw();
    }
    raf = requestAnimationFrame(tick);
  }
  function update() {
    const should = !still && visible && !document.hidden && !!program;
    if (should === running) return;
    running = should;
    if (running) { last = 0; if (!raf) raf = requestAnimationFrame(tick); }
  }

  size();
  draw();   // the first frame (and the only one under reduced motion)
  addEventListener('resize', () => { size(); draw(); }, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { size(); draw(); });   // the hero's height settles with the fonts
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(box);
  }
  document.addEventListener('visibilitychange', update);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); program = null; running = false; });
  canvas.addEventListener('webglcontextrestored', () => { if (setup()) { draw(); update(); } });
  update();
  }
})();
