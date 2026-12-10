(function () {
  'use strict';

  var root = document.documentElement;
  var header = document.querySelector('.site-head');
  var navToggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('primary-nav');
  var progressBar = document.querySelector('.scroll-progress span');
  var reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduceMotion = reduceMotionQuery.matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Header, mobile menu and scroll progress ---------- */

  var ticking = false;

  function paintScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-scrolled', y > 16);
    if (progressBar) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.width = (ratio * 100).toFixed(2) + '%';
    }
    ticking = false;
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(paintScroll);
  }

  paintScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  function setMenu(open) {
    if (!header || !navToggle) return;
    header.classList.toggle('nav-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    var label = navToggle.querySelector('.nav-toggle-label');
    if (label) label.textContent = open ? 'Close' : 'Menu';
  }

  if (navToggle && header) {
    navToggle.addEventListener('click', function () {
      setMenu(!header.classList.contains('nav-open'));
    });
  }

  if (nav) {
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenu(false);
      });
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') setMenu(false);
  });

  document.addEventListener('pointerdown', function (event) {
    if (!header || !header.classList.contains('nav-open')) return;
    if (event.target.closest('.site-head')) return;
    setMenu(false);
  });

  window.addEventListener('resize', function () {
    if (window.innerWidth > 1020) setMenu(false);
  });

  /* ---------- Reveal on scroll ---------- */

  var revealItems = document.querySelectorAll('[data-reveal]');

  function revealAll() {
    revealItems.forEach(function (item) {
      item.classList.add('is-in');
    });
  }

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealAll();
  } else {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -7% 0px', threshold: 0.06 },
    );
    revealItems.forEach(function (item) {
      revealObserver.observe(item);
    });
  }

  /* ---------- Product tour ---------- */

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tour-tab'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.tour-panel'));
  var slides = Array.prototype.slice.call(document.querySelectorAll('.tour-slide'));

  function activateTour(name, focusTab) {
    tabs.forEach(function (tab) {
      var active = tab.getAttribute('data-tour') === name;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.setAttribute('tabindex', active ? '0' : '-1');
      if (active && focusTab) tab.focus();
    });
    panels.forEach(function (panel) {
      var active = panel.getAttribute('data-panel') === name;
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
    });
    slides.forEach(function (slide) {
      var active = slide.getAttribute('data-slide') === name;
      slide.classList.toggle('is-active', active);
    });
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      activateTour(tab.getAttribute('data-tour'), false);
    });
    tab.addEventListener('keydown', function (event) {
      var next = null;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      activateTour(tabs[next].getAttribute('data-tour'), true);
    });
  });

  /* ---------- 3D pointer parallax ---------- */

  var stage = document.querySelector('[data-scene]');
  var deck = stage ? stage.querySelector('.product-deck') : null;
  var layers = stage ? Array.prototype.slice.call(stage.querySelectorAll('[data-layer]')) : [];
  var sceneFrame = null;
  var scenePoint = { x: 0, y: 0 };

  function paintScene() {
    sceneFrame = null;
    if (!stage || !deck) return;
    var rect = stage.getBoundingClientRect();
    var nx = scenePoint.x / rect.width - 0.5;
    var ny = scenePoint.y / rect.height - 0.5;
    deck.style.setProperty('--scene-ry', (nx * 5).toFixed(2) + 'deg');
    deck.style.setProperty('--scene-rx', (-ny * 3.6).toFixed(2) + 'deg');
    layers.forEach(function (layer) {
      var depth = parseFloat(layer.getAttribute('data-depth')) || 1;
      layer.style.setProperty('--tx', (nx * 16 * depth).toFixed(1) + 'px');
      layer.style.setProperty('--ty', (ny * 12 * depth).toFixed(1) + 'px');
    });
  }

  function resetScene() {
    if (!deck) return;
    if (sceneFrame) {
      window.cancelAnimationFrame(sceneFrame);
      sceneFrame = null;
    }
    deck.style.setProperty('--scene-rx', '0deg');
    deck.style.setProperty('--scene-ry', '0deg');
    layers.forEach(function (layer) {
      layer.style.setProperty('--tx', '0px');
      layer.style.setProperty('--ty', '0px');
    });
  }

  if (stage && deck && finePointer && !reduceMotion) {
    stage.addEventListener('pointermove', function (event) {
      var rect = stage.getBoundingClientRect();
      scenePoint.x = event.clientX - rect.left;
      scenePoint.y = event.clientY - rect.top;
      if (sceneFrame) return;
      sceneFrame = window.requestAnimationFrame(paintScene);
    });
    stage.addEventListener('pointerleave', resetScene);
    stage.addEventListener('pointercancel', resetScene);
    window.addEventListener('blur', resetScene);
  }

  /* Card tilt: CSS keeps each card's base rotation, JS only moves its variables. */
  var tiltCards = Array.prototype.slice.call(document.querySelectorAll('.tilt'));

  if (finePointer && !reduceMotion) {
    tiltCards.forEach(function (card) {
      var frame = null;
      var last = { x: 0, y: 0 };

      function update() {
        frame = null;
        var rect = card.getBoundingClientRect();
        var nx = last.x / rect.width - 0.5;
        var ny = last.y / rect.height - 0.5;
        card.style.setProperty('--ry', (nx * 7).toFixed(2) + 'deg');
        card.style.setProperty('--rx', (-ny * 6).toFixed(2) + 'deg');
        card.style.setProperty('--gx', last.x.toFixed(0) + 'px');
        card.style.setProperty('--gy', last.y.toFixed(0) + 'px');
        card.style.willChange = 'transform';
      }

      card.addEventListener('pointermove', function (event) {
        var rect = card.getBoundingClientRect();
        last.x = event.clientX - rect.left;
        last.y = event.clientY - rect.top;
        if (frame) return;
        frame = window.requestAnimationFrame(update);
      });

      card.addEventListener('pointerleave', function () {
        if (frame) {
          window.cancelAnimationFrame(frame);
          frame = null;
        }
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
        card.style.removeProperty('--gx');
        card.style.removeProperty('--gy');
        card.style.removeProperty('will-change');
      });
    });
  }

  /* ---------- Static details ---------- */

  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  reduceMotionQuery.addEventListener('change', function (event) {
    reduceMotion = event.matches;
    if (reduceMotion) {
      revealAll();
      resetScene();
    }
  });
})();
