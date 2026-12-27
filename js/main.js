/*
 * Singularity X Studio: page behaviour
 * Nav toggle, scroll reveals, hero parallax, shooting stars,
 * and the lazy load of the black hole renderer.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.toggle('reduce-motion', reduceMotion.matches);

  // Footer year
  var year = document.getElementById('year');
  if (year) { year.textContent = new Date().getFullYear(); }

  // Mobile navigation
  var toggle = document.querySelector('.nav-toggle');
  var menu = document.getElementById('nav-menu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      toggle.setAttribute('aria-label', open ? 'Open menu' : 'Close menu');
      menu.classList.toggle('is-open', !open);
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open menu');
        menu.classList.remove('is-open');
      }
    });
  }

  // Scroll-triggered reveals
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { revealObserver.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  }

  // Hero copy drifts up slightly and fades as the visitor scrolls away
  var heroInner = document.querySelector('.hero-inner');
  var ticking = false;
  function parallax() {
    ticking = false;
    if (!heroInner || reduceMotion.matches) { return; }
    var y = Math.min(window.scrollY, window.innerHeight);
    heroInner.style.transform = 'translate3d(0,' + (y * 0.18).toFixed(1) + 'px,0)';
    heroInner.style.opacity = Math.max(0, 1 - y / (window.innerHeight * 0.9)).toFixed(3);
  }
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(parallax);
    }
  }, { passive: true });

  // Occasional shooting stars
  var sky = document.querySelector('.shooting-layer');
  function scheduleShot() {
    setTimeout(shoot, 6000 + Math.random() * 9000);
  }
  function shoot() {
    if (!sky || reduceMotion.matches || document.hidden) {
      scheduleShot();
      return;
    }
    var star = document.createElement('span');
    star.className = 'shooting-star';
    star.style.top = (Math.random() * 45) + '%';
    star.style.left = (30 + Math.random() * 60) + '%';
    star.style.animationDuration = (0.9 + Math.random() * 0.6) + 's';
    sky.appendChild(star);
    star.addEventListener('animationend', function () { star.remove(); });
    scheduleShot();
  }
  if (sky && !reduceMotion.matches) { scheduleShot(); }

  // Lazy-load the black hole renderer once the browser is idle
  function loadBlackHole() {
    if (!document.getElementById('bh-canvas')) { return; }
    var script = document.createElement('script');
    script.src = 'js/blackhole.js';
    script.defer = true;
    document.body.appendChild(script);
  }
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(loadBlackHole, { timeout: 1200 });
  } else {
    window.addEventListener('load', function () { setTimeout(loadBlackHole, 150); });
  }
})();
