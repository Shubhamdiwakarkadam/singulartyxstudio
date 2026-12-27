/*
 * Singularity X Studio: live black hole
 * ------------------------------------------------------------------
 * A full-screen raymarched WebGL1 shader (source in index.html).
 * No libraries. Loaded lazily by main.js after the page is idle.
 *
 * - Pauses when the hero is off-screen or the tab is hidden.
 * - Reduced motion: draws one frozen frame, no loop.
 * - Adaptive quality: lowers the render resolution if frames run slow.
 * - Without WebGL, the CSS fallback in index.html is shown instead.
 */
(function () {
  'use strict';

  var canvas = document.getElementById('bh-canvas');
  if (!canvas) { return; }
  var hero = canvas.parentElement;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var coarse = window.matchMedia('(pointer: coarse)');

  function fallback() {
    hero.classList.add('no-webgl');
  }

  var gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance'
  }) || canvas.getContext('experimental-webgl');

  if (!gl) { fallback(); return; }

  function compile(type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('[black hole] shader error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  var vs = compile(gl.VERTEX_SHADER, document.getElementById('bh-vert').textContent);
  var fs = compile(gl.FRAGMENT_SHADER, document.getElementById('bh-frag').textContent);
  if (!vs || !fs) { fallback(); return; }

  var program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[black hole] link error:', gl.getProgramInfoLog(program));
    fallback();
    return;
  }
  gl.useProgram(program);

  // One oversized triangle covers the whole screen
  var buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  var U = {
    time: gl.getUniformLocation(program, 'uTime'),
    center: gl.getUniformLocation(program, 'uCenter'),
    unit: gl.getUniformLocation(program, 'uUnit'),
    mouse: gl.getUniformLocation(program, 'uMouse'),
    scroll: gl.getUniformLocation(program, 'uScroll')
  };

  var state = {
    quality: coarse.matches ? 0.75 : 1.0,   // render-scale multiplier
    width: 0,
    height: 0,
    cx: 0,
    cy: 0,
    unit: 1,
    mouse: [0, 0],
    mouseTarget: [0, 0],
    scroll: 0,
    visible: true,
    running: false,
    ready: false,
    start: performance.now(),
    last: 0,
    samples: []
  };

  function layout() {
    var rect = hero.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var scale = dpr * state.quality;

    state.width = Math.max(2, Math.round(rect.width * scale));
    state.height = Math.max(2, Math.round(rect.height * scale));
    canvas.width = state.width;
    canvas.height = state.height;
    gl.viewport(0, 0, state.width, state.height);

    var w = state.width;
    var h = state.height;
    if (rect.width < 820) {
      // Phone / tablet portrait: hole sits high, copy sits below it.
      // WebGL's y axis points up, so 30% from the top is 70% of the height.
      state.cx = w * 0.5;
      state.cy = h * 0.70;
      state.unit = Math.min(w, h) * 0.2;
    } else {
      // Desktop: hole sits on the right, copy on the left
      state.cx = w * 0.7;
      state.cy = h * 0.5;
      state.unit = Math.min(w, h) * 0.22;
    }
  }

  function draw(now) {
    var t = (now - state.start) / 1000;
    var ox = state.mouse[0] * state.unit * 0.12;
    var oy = state.mouse[1] * state.unit * 0.12 + state.scroll * state.height * 0.08;

    gl.uniform1f(U.time, reduceMotion.matches ? 21.0 : t);
    gl.uniform2f(U.center, state.cx + ox, state.cy + oy);
    gl.uniform1f(U.unit, state.unit);
    gl.uniform2f(U.mouse, state.mouse[0], state.mouse[1]);
    gl.uniform1f(U.scroll, state.scroll);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!state.ready) {
      state.ready = true;
      hero.classList.add('bh-ready');
    }
  }

  function frame(now) {
    if (!state.running) { return; }

    // Adaptive quality: step the resolution down if frames are slow
    var dt = now - state.last;
    state.last = now;
    if (dt > 0 && dt < 250) {
      state.samples.push(dt);
      if (state.samples.length >= 60) {
        var sum = 0;
        for (var i = 0; i < state.samples.length; i++) { sum += state.samples[i]; }
        var avg = sum / state.samples.length;
        state.samples.length = 0;
        if (avg > 26 && state.quality > 0.75) {
          state.quality = Math.max(0.75, state.quality - 0.1);
          layout();
        }
      }
    }

    // Ease the pointer so the hole responds softly, not jerkily
    state.mouse[0] += (state.mouseTarget[0] - state.mouse[0]) * 0.04;
    state.mouse[1] += (state.mouseTarget[1] - state.mouse[1]) * 0.04;

    draw(now);
    requestAnimationFrame(frame);
  }

  function sync() {
    if (reduceMotion.matches) {
      // One still frame, no loop
      state.running = false;
      draw(performance.now());
      return;
    }
    var shouldRun = state.visible && !document.hidden;
    if (shouldRun && !state.running) {
      state.running = true;
      state.last = performance.now();
      requestAnimationFrame(frame);
    } else if (!shouldRun) {
      state.running = false;
    }
  }

  function onResize() {
    layout();
    sync();
    if (reduceMotion.matches) { draw(performance.now()); }
  }

  // Pointer: the hole leans toward the cursor (desktop only)
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') { return; }
    var rect = hero.getBoundingClientRect();
    var x = (e.clientX - rect.left) / rect.width;
    var y = (e.clientY - rect.top) / rect.height;
    state.mouseTarget[0] = Math.max(-1, Math.min(1, x * 2 - 1));
    state.mouseTarget[1] = Math.max(-1, Math.min(1, 1 - y * 2));
  }, { passive: true });

  // Scroll: subtle parallax and camera push-in across the first screen
  window.addEventListener('scroll', function () {
    var vh = window.innerHeight || 1;
    state.scroll = Math.max(0, Math.min(1, window.scrollY / vh));
    if (reduceMotion.matches) { draw(performance.now()); }
  }, { passive: true });

  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', sync);

  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener('change', onResize);
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      state.visible = entries[0].isIntersecting;
      sync();
    }).observe(canvas);
  }

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    state.running = false;
    fallback();
  }, false);

  layout();
  sync();
})();
