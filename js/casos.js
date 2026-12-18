/* Casos (só 0x): arquivo de pastas — porta do board do canvas para JS puro.
   Estado { cur, open, page }. Troca direcional: na seguinte a pasta da frente
   sai pela esquerda e desvanece (reaparece no fundo); na anterior a do fundo
   entra pela direita até à frente. Com o rato carregado, a da frente segue o
   ponteiro até largares. */
(function () {
  'use strict';
  var board = document.querySelector('.caseboard');
  if (!board) return;

  var stage = document.querySelector('.casos-stage');
  var arts = Array.prototype.slice.call(board.querySelectorAll('.f'));
  var N = arts.length;
  if (!N) return;
  var pcs = arts.map(function (a) { return +a.dataset.pc; });
  var names = arts.map(function (a) { return a.dataset.name; });
  var cols = arts.map(function (a) { return a.dataset.color || 'red'; });

  /* As mesmas poses de profundidade que o CSS (.p0..p5). */
  var POSES = [
    'translate3d(0,0,0)',
    'translate3d(6px,-42px,-90px)',
    'translate3d(12px,-80px,-180px)',
    'translate3d(18px,-114px,-270px)',
    'translate3d(24px,-144px,-360px)',
    'translate3d(30px,-170px,-450px)'
  ];

  var where = board.querySelector('.where');
  var prevB = board.querySelector('.ar.prev');
  var nextB = board.querySelector('.ar.next');
  var goB = board.querySelector('.go');
  var clB = board.querySelector('.cl');

  var st = { cur: 0, open: false, page: 0 };
  var busy = false;      // a decorrer uma troca de pasta
  var moved = false;     // acabou de arrastar (evita o clique a seguir)

  function depthOf(i) { return ((i - st.cur) % N + N) % N; }

  function render() {
    board.classList.toggle('is-open', st.open);
    board.classList.toggle('is-closed', !st.open);
    arts.forEach(function (a, i) {
      a.className = 'f ' + cols[i] + ' p' + depthOf(i) + (st.open && i === st.cur ? ' open' : '');
      var oF = st.open && i === st.cur;
      Array.prototype.slice.call(a.querySelectorAll('.leaf')).forEach(function (lf, l) {
        lf.className = 'leaf k' + l +
          (oF && st.page > l ? ' turned' : '') +
          (oF && (st.page === l || st.page === l + 1) ? ' now' : '');
      });
    });
    var last = pcs[st.cur];
    var en = document.documentElement.lang === 'en';
    var nm = en ? (arts[st.cur].dataset.nameEn || names[st.cur]) : names[st.cur];
    var of = en ? ' of ' : ' de ';
    if (st.open) {
      where.textContent = last > 0
        ? nm + '  ·  ' + (st.page + 1) + of + (last + 1)
        : nm + (en ? '  ·  process' : '  ·  processo');
      prevB.disabled = st.page === 0;
      nextB.disabled = st.page === last;
      clB.tabIndex = 0; goB.tabIndex = -1;
    } else {
      where.textContent = nm + '  ·  ' + (st.cur + 1) + of + N;
      prevB.disabled = false; nextB.disabled = false;
      clB.tabIndex = -1; goB.tabIndex = 0;
    }
  }

  var DUR = 660;

  /* Anima uma pasta. A pasta mantém-se SEMPRE opaca; a profundidade (z-index) é
     comandada por UMA segunda animação em degrau (steps(2,jump-none)) que troca o
     z exactamente a meio do percurso — o instante em que a pasta está de canto e
     já fora da silhueta da pilha. Assim nunca há capa translúcida nem costura
     ambígua: enquanto duas capas se sobrepõem, a que se move está claramente por
     cima (erguida), e só passa para trás quando já está livre ao lado.
     zFrom/zTo: 60 = acima de tudo, 1 = atrás de tudo. */
  function animateCard(el, tkf, zFrom, zTo, onDone) {
    el.classList.add('fly');
    el.style.transform = '';
    // finish é idempotente: corra quantas vezes correr, só limpa uma vez. É chamado
    // por onfinish E oncancel E pela promise finished E por um setTimeout de
    // segurança — assim o estado (e o busy, via onDone) NUNCA fica preso, mesmo que
    // um handler da WAAPI não dispare.
    var cleaned = false;
    var finish = function () {
      if (cleaned) return; cleaned = true;
      el.classList.remove('fly');
      el.style.transform = ''; el.style.zIndex = ''; el.style.opacity = '';
      if (onDone) onDone();
    };
    try {
      if (el.animate) {
        el.animate([{ zIndex: zFrom }, { zIndex: zTo }],
          { duration: DUR, easing: 'steps(2, jump-none)', fill: 'none' });
        // Easing simétrico: a 50% do tempo a pasta está exactamente na pose "de canto,
        // livre ao lado" (offset .50), que é onde a animação de z troca a profundidade.
        var a = el.animate(tkf, { duration: DUR, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'none' });
        a.onfinish = finish; a.oncancel = finish;
        if (a.finished && a.finished.then) a.finished.then(finish, finish);
      }
    } catch (e) { /* cai para o setTimeout de segurança */ }
    setTimeout(finish, DUR + 140); // rede de segurança: liberta sempre
  }

  /* Troca de pasta, direcional e física — como tirar uma pasta de uma gaveta.
     dir>0 (SEGUINTE): a pasta da frente é puxada para fora PELA ESQUERDA, vira sobre
       o lombo e recolhe para trás da pilha. A troca de z-index (60 -> fundo) só
       acontece no ponto em que já está totalmente à esquerda, de canto (invisível),
       logo nunca pinta por cima de outra capa.
     dir<0 (ANTERIOR): espelho — a pasta de trás emerge PELA DIREITA, vira e assenta
       à frente; só sobe a z-index (fundo -> 60) quando já está à direita, de canto. */
  function swap(dir, dragT) {
    if (busy || st.open) return;
    busy = true;
    var oldFront = arts[st.cur];
    st.cur = (st.cur + dir + N) % N; st.page = 0;
    var newFront = arts[st.cur];
    render();
    var done = function () { busy = false; };
    var BACK = POSES[N - 1];   // pose do fundo (p5)
    var FRONT = POSES[0];      // pose da frente (p0)
    if (dir > 0) {
      // SEGUINTE: a da frente ergue-se, é puxada para fora pela esquerda, vira sobre
      // o lombo e, já de canto e livre, recolhe para trás da pilha. z: 60 -> 1.
      animateCard(oldFront, [
        { transform: dragT || FRONT, offset: 0 },
        { transform: 'translate3d(-290px,-28px,120px) rotateZ(-6deg) rotateY(20deg)', offset: 0.30 },
        { transform: 'translate3d(-470px,-90px,-10px) rotateZ(-3deg) rotateY(50deg)', offset: 0.50 },
        { transform: 'translate3d(-230px,-150px,-300px) rotateY(24deg)', offset: 0.74 },
        { transform: BACK, offset: 1 }
      ], 60, 1, done);
    } else {
      // ANTERIOR: espelho — a de trás emerge pela direita, vira e assenta à frente.
      // Sobe para a frente só quando já está de canto à direita. z: 1 -> 60.
      animateCard(newFront, [
        { transform: BACK, offset: 0 },
        { transform: 'translate3d(230px,-150px,-300px) rotateY(-24deg)', offset: 0.26 },
        { transform: 'translate3d(470px,-90px,-10px) rotateZ(3deg) rotateY(-50deg)', offset: 0.50 },
        { transform: 'translate3d(290px,-28px,120px) rotateZ(6deg) rotateY(-20deg)', offset: 0.70 },
        { transform: FRONT, offset: 1 }
      ], 1, 60, done);
    }
  }

  function turn(k) { var n = st.page + k; if (st.open && n >= 0 && n <= pcs[st.cur]) { st.page = n; render(); } }
  function step(k) { if (st.open) turn(k); else swap(k); }
  function open() { if (!st.open && !busy) { st.open = true; st.page = 0; render(); } }
  function close() { st.open = false; st.page = 0; render(); }

  function guard(fn) {
    return function () { if (moved) { moved = false; return; } fn(); };
  }

  arts.forEach(function (a) {
    a.querySelector('.cover .fr').addEventListener('click', guard(open));
    Array.prototype.slice.call(a.querySelectorAll('.leaf .fr')).forEach(function (f) {
      f.addEventListener('click', guard(function () { turn(1); }));
    });
    Array.prototype.slice.call(a.querySelectorAll('.leaf .bk')).forEach(function (f) {
      f.addEventListener('click', guard(function () { turn(-1); }));
    });
  });
  goB.addEventListener('click', guard(open));
  clB.addEventListener('click', close);
  prevB.addEventListener('click', function () { step(-1); });
  nextB.addEventListener('click', function () { step(1); });
  board.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  });

  /* Arrastar: a pasta da frente segue o rato/dedo. Ao largar, se passou o limiar,
     completa a troca no sentido do movimento; senão, volta ao sítio. */
  var x0 = null, front = null, lastDx = 0;
  var LIMIT = 55;
  function liveTransform(dx) {
    return 'translate3d(' + (dx * 0.82) + 'px,' + (-Math.abs(dx) * 0.04) + 'px,70px) rotateZ(' + (dx * 0.03) + 'deg)';
  }
  function onMove(e) {
    if (x0 === null || !front) return;
    lastDx = e.clientX - x0;
    front.style.transform = liveTransform(lastDx);
  }
  function onUp() {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    if (x0 === null || !front) { x0 = null; return; }
    var f = front, dx = lastDx; front = null; x0 = null;
    f.classList.remove('grab');
    if (Math.abs(dx) > LIMIT) {
      moved = true; setTimeout(function () { moved = false; }, 0);
      if (dx < 0) { swap(1, f.style.transform); } // seguinte: a da frente (arrastada) voa para trás
      else { f.style.transform = ''; swap(-1); }  // anterior: a de trás entra; esta recua (transição CSS)
    } else {
      f.style.transform = '';                      // volta ao sítio (transição do .f)
    }
  }
  stage.addEventListener('pointerdown', function (e) {
    if (st.open || busy) return;
    // Só arrasta a partir da pilha de pastas; clicar nos botões (setas/fechar) da
    // barra não pode criar um arrasto-fantasma na pasta da frente.
    if (e.target.closest && e.target.closest('.bar')) return;
    if (e.button != null && e.button !== 0) return; // só botão principal
    x0 = e.clientX; lastDx = 0; moved = false;
    front = arts[st.cur];
    front.classList.add('grab');
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  });

  /* O board foi desenhado a 1440×1080; aqui escala-se para a largura da coluna. */
  function fit() {
    var s = stage.clientWidth / 1440;
    board.style.transform = 'scale(' + s + ')';
    stage.style.height = Math.round(1080 * s) + 'px';
  }
  var ro = ('ResizeObserver' in window) ? new ResizeObserver(fit) : null;
  if (ro) ro.observe(stage); else window.addEventListener('resize', fit);

  document.addEventListener('langchange', render);
  render();
  fit();
})();
