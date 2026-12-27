/*
 * Singularity X Studio: live black hole (Gargantua)
 * ------------------------------------------------------------------
 * A full-screen raymarched WebGL1 shader (source in index.html).
 * Rays bend by the Schwarzschild geodesic approximation
 * a = -1.5 h^2 p / r^5, so lensing of the disk and stars is physical.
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

  var TANFOV = Math.tan(31 * Math.PI / 180);
  var CAM0 = { yaw: 0.35, pitch: 0.13, dist: 19.0 };

  function fallback() {
    hero.classList.add('no-webgl');
  }

  var gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance'
  });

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

  // One oversized triangle covers the whole canvas
  var buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  var U = {};
  ['uRes', 'uTime', 'uCamPos', 'uCam', 'uTanFov', 'uBright', 'uDoppler', 'uCenter'].forEach(function (n) {
    U[n] = gl.getUniformLocation(program, n);
  });

  var state = {
    quality: coarse.matches ? 0.75 : 1.0,   // render-scale multiplier
    width: 0,
    height: 0,
    cx: 0,
    cy: 0,
    mouse: [0, 0],
    mouseTarget: [0, 0],
    visible: true,
    running: false,
    ready: false,
    simTime: 0,
    last: 0,
    samples: []
  };

  var camArr = new Float32Array(9);

  function layout() {
    var rect = hero.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var scale = dpr * state.quality;

    state.width = Math.max(2, Math.round(rect.width * scale));
    state.height = Math.max(2, Math.round(rect.height * scale));
    canvas.width = state.width;
    canvas.height = state.height;
    gl.viewport(0, 0, state.width, state.height);

    // WebGL's y axis points up
    if (rect.width < 820) {
      // Phone / tablet portrait: hole sits high, copy sits below it
      state.cx = state.width * 0.5;
      state.cy = state.height * 0.70;
    } else {
      // Desktop: hole sits on the right, copy on the left
      state.cx = state.width * 0.7;
      state.cy = state.height * 0.5;
    }
  }

  // Camera basis, as in the standalone simulation
  function cameraBasis(yaw, pitch, dist) {
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var pos = [dist * cp * sy, dist * sp, dist * cp * cy];
    var fl = Math.hypot(pos[0], pos[1], pos[2]);
    var fwd = [-pos[0] / fl, -pos[1] / fl, -pos[2] / fl];
    var rx = -fwd[2], ry = 0, rz = fwd[0];           // cross(fwd, worldUp): screen right
    var rl = Math.hypot(rx, ry, rz) || 1;
    var right = [rx / rl, ry / rl, rz / rl];
    var up = [right[1] * fwd[2] - right[2] * fwd[1],
              right[2] * fwd[0] - right[0] * fwd[2],
              right[0] * fwd[1] - right[1] * fwd[0]];
    return { pos: pos, right: right, up: up, fwd: fwd };
  }

  function draw(now, t) {
    // Slow cinematic orbit, nudged by the pointer
    var yaw = CAM0.yaw + 0.10 * Math.sin(t * 0.05) + state.mouse[0] * 0.08;
    var pitch = CAM0.pitch + state.mouse[1] * 0.05;
    var cb = cameraBasis(yaw, pitch, CAM0.dist);

    camArr[0] = cb.right[0]; camArr[1] = cb.right[1]; camArr[2] = cb.right[2];
    camArr[3] = cb.up[0];    camArr[4] = cb.up[1];    camArr[5] = cb.up[2];
    camArr[6] = cb.fwd[0];   camArr[7] = cb.fwd[1];   camArr[8] = cb.fwd[2];

    gl.uniform2f(U.uRes, state.width, state.height);
    gl.uniform2f(U.uCenter, state.cx, state.cy);
    gl.uniform1f(U.uTime, t);
    gl.uniform3f(U.uCamPos, cb.pos[0], cb.pos[1], cb.pos[2]);
    gl.uniformMatrix3fv(U.uCam, false, camArr);
    gl.uniform1f(U.uTanFov, TANFOV);
    gl.uniform1f(U.uBright, 1.0);
    gl.uniform1f(U.uDoppler, 1.0);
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

    state.simTime += Math.min(dt, 50) / 1000;

    // Ease the pointer so the hole responds softly, not jerkily
    state.mouse[0] += (state.mouseTarget[0] - state.mouse[0]) * 0.04;
    state.mouse[1] += (state.mouseTarget[1] - state.mouse[1]) * 0.04;

    draw(now, state.simTime);
    requestAnimationFrame(frame);
  }

  function sync() {
    if (reduceMotion.matches) {
      // One still frame, no loop
      state.running = false;
      draw(performance.now(), 21.0);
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
    if (reduceMotion.matches) { draw(performance.now(), 21.0); }
  }

  // Pointer: the hole leans toward the cursor (mouse only)
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') { return; }
    var rect = hero.getBoundingClientRect();
    var x = (e.clientX - rect.left) / rect.width;
    var y = (e.clientY - rect.top) / rect.height;
    state.mouseTarget[0] = Math.max(-1, Math.min(1, x * 2 - 1));
    state.mouseTarget[1] = Math.max(-1, Math.min(1, 1 - y * 2));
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
