(function () {
  'use strict';

  var root = document.documentElement;

  /* ---------- Língua (PT por omissão, EN em data-en*) ---------- */
  // The Portuguese text lives in the HTML; English comes from data-en, data-en-alt and data-en-label.
  // data-en-html keeps inline markup (<b>, <code>) in the translation.
  var TEXT = [['data-en', null], ['data-en-html', 'html'], ['data-en-alt', 'alt'], ['data-en-label', 'aria-label']];
  var META = {
    pt: { title: 'Samuel Rocha — Cibersegurança e software', desc: 'Samuel Rocha (The Architect). Cibersegurança e software: construo sistemas e testo-os até partirem.' },
    en: { title: 'Samuel Rocha — Cybersecurity & software', desc: 'Samuel Rocha (The Architect). Cybersecurity and software: I build systems and test them until they break.' }
  };

  function setLang(lang) {
    TEXT.forEach(function (pair) {
      var attr = pair[0], target = pair[1];
      document.querySelectorAll('[' + attr + ']').forEach(function (el) {
        var store = attr + '-pt';
        var html = target === 'html';
        if (!el.hasAttribute(store)) el.setAttribute(store, html ? el.innerHTML : target ? (el.getAttribute(target) || '') : el.textContent);
        var value = lang === 'en' ? el.getAttribute(attr) : el.getAttribute(store);
        if (html) el.innerHTML = value; else if (target) el.setAttribute(target, value); else el.textContent = value;
      });
    });
    root.lang = lang;
    document.title = META[lang].title;
    document.querySelector('meta[name="description"]').setAttribute('content', META[lang].desc);
    document.querySelectorAll('.lang').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); });
    try { localStorage.setItem('lang', lang); } catch (e) {}
    renderKeys();
    document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  }
  document.querySelectorAll('.lang').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.dataset.lang); });
  });

  /* ---------- Projetos: separadores ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.ptab'));
  function visibleTabs() { return tabs.filter(function (t) { return t.offsetParent !== null; }); }
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { select(tab); });
    tab.addEventListener('keydown', function (e) {
      var vis = visibleTabs();
      var i = vis.indexOf(tab);
      var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: vis.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select(vis[(to + vis.length) % vis.length], true);
    });
  });

  /* ---------- Vida dupla: dev / 0x ---------- */
  var personaBtn = document.querySelector('.persona-sw');
  var heroMark = document.querySelector('.hero-mark');
  var heroGlitch = document.querySelector('.hero-mark-glitch');
  var GLITCH = { toHack: 'assets/brand/glitch/triangle-glitch-v2-to-orange.gif', toDev: 'assets/brand/glitch/triangle-glitch-v2-to-white.gif' };
  var GLITCH_MS = 2650; // the two GIFs' real playback length (17 frames each); the switch must wait for it to finish
  var XOVER_IN_MS = 1100; // the "upside down" warp (vignette/ash/desaturation) builds in before the glitch ends...
  var XOVER_OUT_MS = 500; // ...and lingers this long after the content swap before settling back

  // The GIFs play once. Some browsers keep a finished GIF in memory and, when the same URL comes back,
  // show its last frame (already the new colour) instead of playing it. A fresh blob URL per switch
  // is a new image every time, so the glitch always starts from the first frame.
  var glitchData = {};
  var glitchUrl = '';
  function loadGlitch(p) {
    if (!glitchData[p]) {
      glitchData[p] = fetch(p === 'hack' ? GLITCH.toHack : GLITCH.toDev)
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then(function (blob) { glitchData[p].blob = blob; })
        .catch(function () { delete glitchData[p]; });
    }
    return glitchData[p];
  }
  function playGlitch(p) {
    var data = glitchData[p];
    if (glitchUrl) URL.revokeObjectURL(glitchUrl);
    glitchUrl = data && data.blob ? URL.createObjectURL(data.blob) : '';
    // Not downloaded yet: a new query string has the same effect.
    heroGlitch.src = glitchUrl || (p === 'hack' ? GLITCH.toHack : GLITCH.toDev) + '?t=' + Date.now();
    heroGlitch.hidden = false;
  }

  function applyPersona(p) {
    root.dataset.persona = p;
    if (personaBtn) {
      personaBtn.setAttribute('aria-pressed', String(p === 'hack'));
      personaBtn.querySelector('i').textContent = p === 'hack' ? '0x' : 'dev';
    }
    // a selected tab that just got hidden (e.g. pocketme in hack mode) needs a visible fallback
    var selected = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0];
    if (selected && selected.offsetParent === null) {
      var vis = visibleTabs();
      if (vis[0]) select(vis[0]);
    }
  }

  // The glitch plays first, on the old page; the page itself only switches
  // the instant the glitch finishes, not alongside it.
  function setPersona(p) {
    if (!heroMark || !heroGlitch) { applyPersona(p); return; }
    playGlitch(p);
    heroMark.style.opacity = '0';
    clearTimeout(setPersona._t1);
    clearTimeout(setPersona._t2);
    clearTimeout(setPersona._t3);
    setPersona._t1 = setTimeout(function () {
      root.classList.add('xover-on');
    }, GLITCH_MS - XOVER_IN_MS);
    setPersona._t2 = setTimeout(function () {
      applyPersona(p);
      heroGlitch.hidden = true;
      heroMark.style.opacity = '1';
    }, GLITCH_MS);
    setPersona._t3 = setTimeout(function () {
      root.classList.remove('xover-on');
    }, GLITCH_MS + XOVER_OUT_MS);
  }
  if (personaBtn) {
    if (heroMark && heroGlitch) {
      ['pointerenter', 'focus'].forEach(function (type) {
        personaBtn.addEventListener(type, function () { loadGlitch('hack'); loadGlitch('dev'); }, { once: true });
      });
    }
    personaBtn.addEventListener('click', function () {
      setPersona(root.dataset.persona === 'hack' ? 'dev' : 'hack');
    });
  }

  /* ---------- Ferramentas: o teclado ---------- */
  var kbd = document.querySelector('.kbd');
  var typed = [];

  function legend(key, which) {
    if (which === 'b') return key.dataset.b;
    return (root.lang === 'en' && key.dataset.xEn) || key.dataset.x;
  }

  function renderKeys() {
    if (!kbd) return;
    var breaking = kbd.dataset.mode === 'break';
    kbd.querySelectorAll('.key[data-b]').forEach(function (key) {
      var main = legend(key, breaking ? 'x' : 'b');
      var alt = legend(key, breaking ? 'b' : 'x');
      key.replaceChildren();
      var a = document.createElement('span'); a.className = 'alt mono'; a.textContent = alt;
      var m = document.createElement('span'); m.className = 'main'; m.textContent = main;
      key.append(a, m);
      key.classList.toggle('blank', !main);
      key.setAttribute('aria-label', main || '—');
      key.disabled = !main;
    });
    kbd.querySelector('.prompt').textContent = breaking ? 'root@break:~#' : 'architect@build:~$';
    kbd.querySelector('.typed').textContent = typed.join(' ');
    kbd.querySelectorAll('[data-mode-set]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.modeSet === kbd.dataset.mode));
    });
  }

  if (kbd) {
    kbd.addEventListener('click', function (e) {
      var mode = e.target.closest('[data-mode-set]');
      if (mode) {
        kbd.dataset.mode = mode.dataset.modeSet;
        typed = [];
        renderKeys();
        return;
      }
      var key = e.target.closest('.key[data-b]');
      if (!key || key.disabled) return;
      var word = key.getAttribute('aria-label').toLowerCase().replace(/\s+/g, '-');
      typed = typed.concat(word).slice(-5);
      kbd.querySelector('.typed').textContent = typed.join(' ');
    });
  }

  /* O teclado a sério também manda: Caps Lock liga o Quebrar, Shift troca enquanto está carregado. */
  if (kbd) {
    var caps = false, shift = false;
    var setMode = function () {
      var mode = caps !== shift ? 'break' : 'build';
      if (kbd.dataset.mode === mode) return;
      kbd.dataset.mode = mode;
      typed = [];
      renderKeys();
    };
    var press = function (sel, on) {
      var key = kbd.querySelector(sel);
      if (key) key.classList.toggle('down', on);
    };
    // Linux only releases Caps Lock after the keyup, so while turning it off both of its own events
    // still say "on". There, each press flips the last known state, and any other event (the mouse,
    // another key) gives the real one.
    var linux = /linux/i.test(navigator.platform) && !/android/i.test(navigator.userAgent);
    var lock = false, held = false;
    var setLock = function (on) {
      if (on === lock) return;
      lock = caps = on;
      setMode();
    };
    var sync = function (e) {
      if (typeof e.getModifierState !== 'function') return;
      if (linux && e.key === 'CapsLock') {
        if (e.type === 'keydown' && !held) setLock(!lock);
        held = e.type === 'keydown';
        return;
      }
      if (!linux) caps = e.getModifierState('CapsLock');
      else if (!held) setLock(e.getModifierState('CapsLock'));
      shift = e.shiftKey;
      press('[data-mode-set="build"]', shift);
      setMode();
    };
    document.addEventListener('keydown', function (e) {
      if (e.key === 'CapsLock' || e.key === 'Shift') sync(e);
    });
    document.addEventListener('keyup', function (e) {
      if (e.key === 'CapsLock' || e.key === 'Shift') sync(e);
    });
    if (linux) {
      ['pointermove', 'pointerdown', 'keydown'].forEach(function (type) {
        document.addEventListener(type, function (e) {
          if (!held && e.key !== 'CapsLock' && e.key !== 'Shift' && e.getModifierState) setLock(e.getModifierState('CapsLock'));
        }, { passive: true });
      });
    }
    // Clicking the on-screen keys still works: it sets the mode as if Caps Lock had been toggled.
    kbd.addEventListener('click', function (e) {
      var mode = e.target.closest('[data-mode-set]');
      if (mode) caps = mode.dataset.modeSet === 'break';
    });
    // Keyboard users keep the focus ring; it is hidden only while the mouse is being used.
    kbd.addEventListener('pointerdown', function () { kbd.classList.add('pointer'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Tab') kbd.classList.remove('pointer'); });
    window.addEventListener('blur', function () { shift = false; held = false; press('[data-mode-set="build"]', false); setMode(); });
  }

  /* ---------- Cabeçalho fixo: compacto ao descer, e marca a secção onde estás ---------- */
  var header = document.querySelector('.site-header');
  var onScroll = function () { header.classList.toggle('stuck', window.scrollY > 40); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  var links = {};
  document.querySelectorAll('.nav a[href^="#"]').forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    (links[id] = links[id] || []).push(a);
  });
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        Object.keys(links).forEach(function (id) { links[id].forEach(function (a) { a.removeAttribute('aria-current'); }); });
        if (links[entry.target.id]) links[entry.target.id].forEach(function (a) { a.setAttribute('aria-current', 'true'); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main section[id]').forEach(function (section) { spy.observe(section); });
  }

  /* ---------- Cursor: o triângulo ---------- */
  // The tip of the triangle (29, 242 in the 436px logo) is the hotspot: 2.5px, 20.5px at 37px.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = '<img src="assets/brand/triangle.jpg" alt="" width="37" height="37">';
    document.body.appendChild(cursor);
    root.classList.add('tri-cursor');
    var cx = 0, cy = 0, frame = 0;
    var place = function () { frame = 0; cursor.style.transform = 'translate(' + (cx - 2.5) + 'px,' + (cy - 20.5) + 'px)'; };
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      cx = e.clientX; cy = e.clientY;
      cursor.classList.add('on');
      cursor.classList.toggle('link', !!e.target.closest('a, button:not(:disabled), summary, [role="tab"]'));
      if (!frame) frame = requestAnimationFrame(place);
    });
    document.addEventListener('pointerdown', function () { cursor.classList.add('down'); });
    document.addEventListener('pointerup', function () { cursor.classList.remove('down'); });
    document.documentElement.addEventListener('mouseleave', function () { cursor.classList.remove('on'); });

    // Menus and drags belong to the browser: the page stops getting moves there, so step aside
    // until the next pointermove instead of leaving a second, frozen cursor behind.
    ['contextmenu', 'dragstart', 'pointercancel'].forEach(function (type) {
      document.addEventListener(type, function () { cursor.classList.remove('on'); });
    });
    window.addEventListener('blur', function () { cursor.classList.remove('on'); });
    // Selected text brings up the browser's own mini menu (Edge): while there is a selection the
    // logo is the real system cursor (assets/brand/cursor.svg), so there is never more than one.
    document.addEventListener('selectionchange', function () {
      var s = document.getSelection();
      root.classList.toggle('tri-native', !!s && !s.isCollapsed);
    });

    /* No 0x o cursor falha de vez em quando, com a regra do logo em glitch: um fotograma por
       letra de ARCHITECT, 8 faixas = os 8 bits ASCII da letra, 1 = faixa desviada. */
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var TRI = 'M28.07 242.90L336.07 89.51L384.04 313.70L218.35 280.75L249.94 286.47L380.20 308.37L332.45 91.30L363.33 284.72L380.07 308.25L346.78 290.28L144.30 265.51L131.63 263.52Z';
      var clips = '', bands = '';
      for (var b = 0; b < 8; b++) {
        clips += '<clipPath id="cur-b' + b + '"><rect x="0" y="' + (89 + b * 28.2) + '" width="436" height="28.7"/></clipPath>';
        bands += '<g><path clip-path="url(#cur-b' + b + ')" d="' + TRI + '"/></g>';
      }
      cursor.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 436 436"><defs>' + clips + '</defs>' +
        '<path fill="#c33a28" d="' + TRI + '"/><path fill="#3fb6a8" d="' + TRI + '"/><g fill="#fff">' + bands + '</g></svg>');
      var ghosts = cursor.querySelectorAll('svg > path');
      var rows = cursor.querySelectorAll('svg > g > g');
      var WORD = 'ARCHITECT';
      var letter = function (n) {
        if (n === WORD.length || root.dataset.persona !== 'hack') { cursor.classList.remove('glitch'); return; }
        var code = WORD.charCodeAt(n), side = n % 2 ? -1 : 1;
        rows.forEach(function (row, i) { row.setAttribute('transform', 'translate(' + ((code >> (7 - i)) & 1 ? 75 * side : 0) + ' 0)'); });
        ghosts[0].setAttribute('transform', 'translate(' + -45 * side + ' -22)');
        ghosts[1].setAttribute('transform', 'translate(' + 45 * side + ' 22)');
        cursor.classList.add('glitch');
        setTimeout(letter, 70, n + 1);
      };
      var nextGlitch = function () {
        setTimeout(function () {
          if (root.dataset.persona === 'hack' && cursor.classList.contains('on')) letter(0);
          nextGlitch();
        }, 4000 + Math.random() * 5000);
      };
      nextGlitch();
    }
  }

  var saved = 'pt';
  try { saved = localStorage.getItem('lang') === 'en' ? 'en' : 'pt'; } catch (e) {}
  if (saved === 'en') setLang('en'); else renderKeys();
})();
