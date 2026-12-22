/* Arsenal (só 0x): a caixa abre-se ao meio, desliza para a esquerda e dá as cartas.
   A carta escolhida vem ao centro e vira-se: as notas estão impressas no verso.
   A geometria está toda em css/arsenal.css; aqui só mudam os estados. */
(function () {
  'use strict';
  var root = document.querySelector('.ars');
  if (!root) return;
  var fitEl = root.parentElement;
  var world = root.querySelector('.ar-world');
  var box = root.querySelector('.ar-box');
  var front = root.querySelector('.ar-front');
  var live = document.querySelector('.ar-sr');
  var cards = Array.prototype.slice.call(root.querySelectorAll('.ar-card'));
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var state = 'shut';   // shut > busy > out > busy > shut
  var sel = null;
  var hovT = 0;

  function later(fn, ms) { setTimeout(fn, reduce.matches ? 0 : ms); }

  /* zoom (e não transform: scale) para o texto ser desenhado já no tamanho final */
  function fit() {
    var w = fitEl.clientWidth;
    if (!w) return;
    var m = w < 960;
    root.classList.toggle('is-m', m);
    root.style.zoom = m ? Math.min(1.2, w / 390) : Math.min(1, w / 1280);
  }

  function say() {
    if (!sel) { live.textContent = ''; return; }
    var t = function (q) { return sel.querySelector(q).textContent; };
    live.textContent = sel.getAttribute('aria-label') + '. ' + t('.ar-nw') + ' ' + t('.ar-nf i') + ': ' + t('.ar-nf p');
  }

  function hover(h) {
    cards.forEach(function (c, j) {
      var d = h == null || cards[h] === sel ? 0 : j - h;
      c.classList.toggle('hov', j === h);
      c.style.setProperty('--sp', d ? (d < 0 ? -1 : 1) * (Math.abs(d) === 1 ? 22 : 12) + 'px' : '0px');
    });
  }

  function show(i) {
    var next = i == null || sel === cards[i] ? null : cards[i];
    if (sel) { sel.classList.remove('sel'); sel.setAttribute('aria-pressed', 'false'); }
    sel = next;
    root.classList.toggle('has-sel', !!sel);
    hover(null);
    if (sel) { sel.classList.add('sel'); sel.setAttribute('aria-pressed', 'true'); }
    say();
  }

  function step(k) {
    var i = sel ? cards.indexOf(sel) + k : (k > 0 ? 0 : cards.length - 1);
    show((i + cards.length) % cards.length);
    if (sel) sel.focus({ preventScroll: true });
  }

  function open() {
    state = 'busy';
    world.style.transform = '';
    root.classList.add('open');
    box.setAttribute('aria-expanded', 'true');
    later(function () { root.classList.add('rise'); }, 1050);
    later(function () { root.classList.add('dealt'); }, 1950);
    later(function () {
      state = 'out';
      root.classList.add('ready');
      cards.forEach(function (c) { c.inert = false; c.tabIndex = 0; });
    }, 1950 + cards.length * 90 + 850);
  }

  function close() {
    state = 'busy';
    show(null);
    root.classList.remove('ready');
    box.setAttribute('aria-expanded', 'false');
    cards.forEach(function (c) { c.inert = true; c.tabIndex = -1; });
    root.classList.remove('dealt');
    later(function () { root.classList.remove('rise'); }, 1850);
    later(function () { root.classList.remove('open'); }, 2650);
    later(function () { state = 'shut'; }, 4200);
  }

  function toggle() { if (state === 'shut') open(); else if (state === 'out') close(); }

  function onKey(el, fn) {
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
    });
  }

  box.addEventListener('click', toggle);
  onKey(box, toggle);
  box.addEventListener('mousemove', function (e) {
    if (state !== 'shut' || reduce.matches) return;
    var r = front.getBoundingClientRect();
    var dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
    world.style.transform = 'rotateX(' + (-15 - dy * 8).toFixed(2) + 'deg) rotateY(' + (-34 + dx * 14).toFixed(2) + 'deg)';
  });
  box.addEventListener('mouseleave', function () { world.style.transform = ''; });

  root.addEventListener('mousemove', function (e) {
    var r = root.getBoundingClientRect();
    root.style.setProperty('--mx', ((e.clientX - r.left) / r.width).toFixed(3));
  });

  cards.forEach(function (c, i) {
    c.setAttribute('aria-pressed', 'false');
    c.addEventListener('click', function () { if (state === 'out') show(i); });
    onKey(c, function () { if (state === 'out') show(i); });
    c.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch' || state !== 'out' || c === sel) return;
      clearTimeout(hovT); hover(i);
    });
    c.addEventListener('pointerleave', function () {
      clearTimeout(hovT); hovT = setTimeout(function () { hover(null); }, 70);
    });
  });

  root.querySelector('.ar-stage').addEventListener('click', function (e) {
    if (sel && !e.target.closest('.ar-card, .ar-box')) show(null);
  });
  root.addEventListener('keydown', function (e) {
    if (state !== 'out') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'Escape' && sel) show(null);
  });

  /* toque: com uma carta aberta, deslizar para o lado passa à seguinte */
  var tx = 0, ty = 0;
  root.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  root.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (sel && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(fitEl);
  else window.addEventListener('resize', fit);
  document.addEventListener('langchange', say);
  fit();
})();
