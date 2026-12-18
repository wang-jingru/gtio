/* ===== 榫卯 H5 · 交互控制 ===== */
(function () {
  'use strict';

  const pages = Array.from(document.querySelectorAll('.page'));
  const deck = document.getElementById('deck');
  const dotsBox = document.getElementById('dots');
  const pageNow = document.getElementById('pageNow');
  const scrollHint = document.getElementById('scrollHint');
  const modal = document.getElementById('modal');
  const toastEl = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  const toastIcon = document.getElementById('toastIcon');
  const total = pages.length;

  let current = 0;
  let navLock = false;
  let isDragging = false;
  let lastDragEnd = 0;

  /* ---------- 视口高度（兼容移动端地址栏） ---------- */
  function setVH() {
    document.documentElement.style.setProperty('--vh', (window.innerHeight * 0.01) + 'px');
  }
  setVH();

  /* ---------- 导航圆点 ---------- */
  pages.forEach(function (_, i) {
    const b = document.createElement('button');
    b.className = 'dot' + (i === 0 ? ' is-active' : '');
    b.type = 'button';
    b.setAttribute('aria-label', '跳转到第 ' + (i + 1) + ' 页');
    b.addEventListener('click', function () { goTo(i); });
    dotsBox.appendChild(b);
  });
  const dots = Array.from(dotsBox.children);

  function goTo(index, instant) {
    if (index < 0 || index >= total) return;
    if (index === current && !instant) return;
    current = index;
    if (instant) deck.style.transition = 'none';
    deck.style.transform = 'translateY(-' + (index * window.innerHeight) + 'px)';
    if (instant) requestAnimationFrame(function () { deck.style.transition = ''; });

    dots.forEach(function (d, i) { d.classList.toggle('is-active', i === index); });
    pageNow.textContent = String(index + 1).padStart(2, '0');
    pages.forEach(function (p, i) {
      p.classList.toggle('is-active', i === index);
      if (i !== index) {
        const inner = p.querySelector('.page-inner');
        if (inner) inner.scrollTop = 0;
      }
    });
    scrollHint.classList.toggle('is-hidden', index !== 0);
    navLock = true;
    setTimeout(function () { navLock = false; }, 560);
  }

  /* ---------- 入场动效错峰 ---------- */
  pages.forEach(function (p) {
    Array.from(p.querySelectorAll('.reveal')).forEach(function (el, i) {
      el.style.transitionDelay = (i * 65) + 'ms';
    });
    Array.from(p.querySelectorAll('.reveal-group')).forEach(function (g) {
      Array.from(g.children).forEach(function (el, i) {
        el.style.transitionDelay = (i * 85) + 'ms';
      });
    });
  });

  pages[0].classList.add('is-active');
  goTo(0, true);

  // 支持 #pN 深链，便于直接打开指定页面
  const hashMatch = /^#p(\d+)$/.exec(window.location.hash || '');
  if (hashMatch) {
    const targetPage = Math.min(total, Math.max(1, Number(hashMatch[1]))) - 1;
    if (targetPage !== 0) goTo(targetPage, true);
  }

  /* ---------- 提示条 ---------- */
  let toastTimer = null;
  function toast(msg, icon) {
    toastText.textContent = msg;
    toastIcon.textContent = icon || '✓';
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-show'); }, 2400);
  }

  /* ---------- 弹窗 ---------- */
  function modalOpen() { return modal.classList.contains('is-open'); }
  function openModal(kicker, title, html, audioText) {
    document.getElementById('modalKicker').textContent = kicker;
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = html;
    const audioBtn = document.getElementById('audioBtn');
    audioBtn.style.display = audioText ? 'flex' : 'none';
    audioCurrent = audioText || '';
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
  }
  function closeModal() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    stopAudio();
  }
  document.getElementById('modalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });

  /* ---------- 语音解说 ---------- */
  let audioCurrent = '';
  let speaking = false;
  const audioBtn = document.getElementById('audioBtn');
  const audioLabel = document.getElementById('audioLabel');

  function startAudio(text) {
    if (!text) return;
    if (!('speechSynthesis' in window)) {
      toast('当前浏览器不支持语音解说', '!');
      return;
    }
    stopAudio();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 0.86;
    utter.pitch = 1;
    utter.onend = function () {
      speaking = false;
      audioLabel.textContent = '重新播放解说';
    };
    utter.onerror = function () {
      speaking = false;
      audioLabel.textContent = '播放语音解说';
    };
    speechSynthesis.speak(utter);
    speaking = true;
    audioLabel.textContent = '停止解说';
  }
  function stopAudio() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    speaking = false;
    audioLabel.textContent = '播放语音解说';
  }
  audioBtn.addEventListener('click', function () {
    if (speaking) stopAudio();
    else startAudio(audioCurrent);
  });

  /* ---------- 滑动翻页（含内部滚动边界判断） ---------- */
  let startY = 0, startX = 0, startScroll = 0, touching = false;
  pages.forEach(function (page, i) {
    page.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || isDragging || modalOpen()) return;
      touching = true;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      const inner = page.querySelector('.page-inner');
      startScroll = inner ? inner.scrollTop : 0;
    }, { passive: true });

    page.addEventListener('touchend', function (e) {
      if (!touching) return;
      touching = false;
      if (modalOpen() || isDragging || Date.now() - lastDragEnd < 420) return;
      const t = e.changedTouches[0];
      const dy = startY - t.clientY;
      const dx = Math.abs(startX - t.clientX);
      if (Math.abs(dy) < 52 || Math.abs(dy) < dx * 1.15) return;
      const inner = page.querySelector('.page-inner');
      const atBottom = !inner || inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 4;
      const atTop = !inner || inner.scrollTop <= 4;
      if (dy > 0 && atBottom) goTo(i + 1);
      else if (dy < 0 && atTop) goTo(i - 1);
    }, { passive: true });
  });

  /* ---------- 滚轮 / 键盘（桌面预览） ---------- */
  let wheelLock = false;
  window.addEventListener('wheel', function (e) {
    if (modalOpen() || isDragging) return;
    const inner = pages[current].querySelector('.page-inner');
    const down = e.deltaY > 0;
    const atBottom = !inner || inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 3;
    const atTop = !inner || inner.scrollTop <= 3;
    if ((down && atBottom) || (!down && atTop)) {
      if (wheelLock || navLock) return;
      wheelLock = true;
      goTo(current + (down ? 1 : -1));
      setTimeout(function () { wheelLock = false; }, 820);
    }
  }, { passive: true });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalOpen()) { closeModal(); return; }
    if (modalOpen()) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault(); goTo(current + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault(); goTo(current - 1);
    }
  });

  window.addEventListener('resize', function () {
    setVH();
    deck.style.transition = 'none';
    deck.style.transform = 'translateY(-' + (current * window.innerHeight) + 'px)';
    requestAnimationFrame(function () { deck.style.transition = ''; });
  });

  /* ---------- 第 2 页：目录热区跳转 ---------- */
  document.querySelectorAll('.toc-item').forEach(function (b) {
    b.addEventListener('click', function () { goTo(Number(b.dataset.target)); });
  });

  /* ---------- 第 3 页：年代注释弹窗 ---------- */
  const yearNotes = {
    hemudu: {
      title: '河姆渡遗址',
      html: '位于浙江余姚，距今约七千年。考古发掘出带榫卯的木构件，是中国已知最早的榫卯实证之一。'
    },
    millennium: {
      title: '七千年演进',
      html: '从河姆渡的干栏式建筑，到唐宋大木作与明清家具，榫卯形制不断演进，工艺沿用至今。'
    }
  };
  document.querySelectorAll('.year-tag').forEach(function (b) {
    b.addEventListener('click', function () {
      const n = yearNotes[b.dataset.note];
      if (n) openModal('历史注释', n.title, '<p>' + n.html + '</p>', '');
    });
  });

  /* ---------- 第 4 页：受力示意图切换 ---------- */
  const captions = [
    '凹凸相合 · 榫入卯眼，构件彼此锁定',
    '受力咬合 · 承重越大，咬合越紧',
    '胀缩缓冲 · 留有余地，不易开裂'
  ];
  let diagramIndex = 0;
  const forcePanels = document.querySelectorAll('.force-panel');
  const diaDots = document.querySelectorAll('.dia-dot');
  const diagramCaption = document.getElementById('diagramCaption');

  function setDiagram(i) {
    diagramIndex = (i + 3) % 3;
    forcePanels.forEach(function (p, idx) { p.classList.toggle('is-active', idx === diagramIndex); });
    diaDots.forEach(function (d, idx) { d.classList.toggle('is-active', idx === diagramIndex); });
    diagramCaption.textContent = captions[diagramIndex];
  }
  diaDots.forEach(function (d) {
    d.addEventListener('click', function () { setDiagram(Number(d.dataset.panel)); });
  });
  const stage = document.getElementById('diagramStage');
  let dsx = 0, dsy = 0;
  stage.addEventListener('touchstart', function (e) {
    dsx = e.touches[0].clientX; dsy = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    const dx = e.changedTouches[0].clientX - dsx;
    const dy = e.changedTouches[0].clientY - dsy;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) setDiagram(diagramIndex + (dx < 0 ? 1 : -1));
  }, { passive: true });

  /* ---------- 第 5 页：构件点击 + 音频解说 ---------- */
  const components = {
    dovetail: {
      no: '01', title: '燕尾榫',
      desc: '形如燕尾，外宽内窄。榫头呈梯形，嵌入相应卯眼后不易被拉出，抗拉性能极佳。',
      scene: '常用场景：抽屉、箱体与柜体的角部连接。',
      meaning: '寓意：外张内收，越拉越紧。',
      audio: '燕尾榫，形如燕尾，外宽内窄。榫头呈梯形，嵌入卯眼后不易被拉出，抗拉性能极佳，常用于抽屉与箱体。它寓意外张内收，越拉越紧。'
    },
    zongjiao: {
      no: '02', title: '粽角榫',
      desc: '三根构件在角部以四十五度相交，外表只显三条接缝，形似粽子之角，结构紧密而外观平整。',
      scene: '常用场景：柜体、桌面边框与方凳转角。',
      meaning: '寓意：三方相拥，浑然一体。',
      audio: '粽角榫，三根构件在角部以四十五度相交，外表只显三条接缝，形似粽子之角，结构紧密而外观平整。它寓意三方相拥，浑然一体。'
    },
    bawang: {
      no: '03', title: '霸王枨',
      desc: '隐藏于桌面之下的斜撑，一端连接腿足，一端托住桌面，将承重巧妙传导，外观却不见支撑。',
      scene: '常用场景：明式条案、方桌与画桌。',
      meaning: '寓意：藏力于内，四两拨千斤。',
      audio: '霸王枨，隐藏于桌面之下的斜撑，一端连接腿足，一端托住桌面，将承重巧妙传导，外观却不见支撑。它寓意藏力于内，四两拨千斤。'
    },
    qikou: {
      no: '04', title: '企口榫',
      desc: '板材一侧出舌、一侧开槽，相邻两块依次咬合，接缝紧密且能适应木材的微量伸缩。',
      scene: '常用场景：地板、壁板与柜体背板。',
      meaning: '寓意：彼此咬合，铺展成面。',
      audio: '企口榫，板材一侧出舌，一侧开槽，相邻两块依次咬合，接缝紧密，且能适应木材的微量伸缩。它寓意彼此咬合，铺展成面。'
    }
  };
  document.querySelectorAll('.component-card').forEach(function (card) {
    card.addEventListener('click', function () {
      document.querySelectorAll('.component-card').forEach(function (c) {
        c.classList.toggle('is-active', c === card);
      });
      const c = components[card.dataset.comp];
      if (!c) return;
      const html = '<p>' + c.desc + '</p><p>' + c.scene + '</p><span class="meaning">' + c.meaning + '</span>';
      openModal('经典构件 · ' + c.no, c.title, html, c.audio);
      startAudio(c.audio);
    });
  });

  /* ---------- 第 6 页：拖拽排序 ---------- */
  const sortList = document.getElementById('sortList');
  let dragging = null, ghost = null, dragOffset = 0;

  sortList.addEventListener('pointerdown', function (e) {
    const card = e.target.closest('.sort-card');
    if (!card) return;
    isDragging = true;
    dragging = card;
    sortList.querySelectorAll('.sort-card').forEach(function (c) { c.classList.remove('is-correct'); });
    const rect = card.getBoundingClientRect();
    ghost = card.cloneNode(true);
    ghost.classList.add('drag-ghost');
    ghost.style.width = rect.width + 'px';
    ghost.style.height = rect.height + 'px';
    ghost.style.left = rect.left + 'px';
    ghost.style.top = rect.top + 'px';
    document.body.appendChild(ghost);
    dragOffset = e.clientY - rect.top;
    card.classList.add('is-source');
    try { card.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    e.preventDefault();
  });

  sortList.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    ghost.style.top = (e.clientY - dragOffset) + 'px';
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const target = under ? under.closest('.sort-card') : null;
    sortList.querySelectorAll('.sort-card').forEach(function (c) { c.classList.remove('is-over'); });
    if (target && target !== dragging && target.parentElement === sortList) {
      target.classList.add('is-over');
      const r = target.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) sortList.insertBefore(dragging, target);
      else sortList.insertBefore(dragging, target.nextSibling);
    }
    e.preventDefault();
  });

  function endDrag() {
    if (!dragging) return;
    dragging.classList.remove('is-source');
    sortList.querySelectorAll('.sort-card').forEach(function (c) { c.classList.remove('is-over'); });
    if (ghost) ghost.remove();
    ghost = null;
    dragging = null;
    isDragging = false;
    lastDragEnd = Date.now();
    Array.from(sortList.children).forEach(function (c, i) {
      c.querySelector('.sort-no').textContent = String(i + 1).padStart(2, '0');
    });
  }
  sortList.addEventListener('pointerup', endDrag);
  sortList.addEventListener('pointercancel', endDrag);

  document.getElementById('checkOrder').addEventListener('click', function () {
    const order = Array.from(sortList.children).map(function (c) { return Number(c.dataset.step); });
    const ok = order.every(function (v, i) { return v === i; });
    if (ok) {
      Array.from(sortList.children).forEach(function (c) { c.classList.add('is-correct'); });
      toast('工序顺序正确 · 从原木到构件，毫厘必较', '✓');
    } else {
      const firstWrong = order.findIndex(function (v, i) { return v !== i; });
      toast('顺序还有偏差，请从第 ' + (firstWrong + 1) + ' 步再看看', '!');
    }
  });

  /* ---------- 第 7 页：哲学关键词高亮 ---------- */
  const philoTexts = {
    yinyang: '阴阳互补 — 凸者为阳，凹者为阴；一阳一阴，互为成全。',
    xushi: '虚实相生 — 卯眼为虚，榫头为实；虚位以待，实者入之。',
    zhongyong: '中庸与共生 — 构件彼此支撑、相互让位，不求独占其力。',
    kechai: '可拆可续 — 不以绝对牢固为目标，而求历久弥新、可修可续。'
  };
  document.querySelectorAll('.kw').forEach(function (k) {
    k.addEventListener('click', function () {
      const key = k.dataset.key;
      document.querySelectorAll('.kw').forEach(function (x) { x.classList.toggle('is-on', x === k); });
      document.querySelectorAll('.dia-part').forEach(function (p) {
        p.classList.toggle('hl', p.dataset.key === key);
      });
      document.getElementById('philoHint').textContent = philoTexts[key] || '';
    });
  });

  /* ---------- 第 8 页：传统 / 创新切换 ---------- */
  let heritageIndex = 0;
  const heritagePanels = document.querySelectorAll('.heritage-panel');
  const heritageTabs = document.querySelectorAll('.heritage-tab');
  function setHeritage(i) {
    heritageIndex = i ? 1 : 0;
    heritagePanels.forEach(function (p, idx) { p.classList.toggle('is-active', idx === heritageIndex); });
    heritageTabs.forEach(function (t, idx) {
      t.classList.toggle('is-active', idx === heritageIndex);
      t.setAttribute('aria-selected', idx === heritageIndex ? 'true' : 'false');
    });
  }
  heritageTabs.forEach(function (t) {
    t.addEventListener('click', function () { setHeritage(Number(t.dataset.side)); });
  });
  const heritageStage = document.getElementById('heritageStage');
  let hx = 0, hy = 0;
  heritageStage.addEventListener('touchstart', function (e) {
    hx = e.touches[0].clientX; hy = e.touches[0].clientY;
  }, { passive: true });
  heritageStage.addEventListener('touchend', function (e) {
    const dx = e.changedTouches[0].clientX - hx;
    const dy = e.changedTouches[0].clientY - hy;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) setHeritage(dx < 0 ? 1 : 0);
  }, { passive: true });

  /* ---------- 第 9 页：知识问答 ---------- */
  let quizDone = false;
  const quizOptions = Array.from(document.querySelectorAll('.quiz-option'));
  const quizFeedback = document.getElementById('quizFeedback');
  quizOptions.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (quizDone) return;
      quizDone = true;
      const answer = btn.dataset.answer;
      const correct = answer === 'B';
      btn.classList.add(correct ? 'is-correct' : 'is-wrong');
      if (!correct) {
        quizOptions.forEach(function (b) { if (b.dataset.answer === 'B') b.classList.add('is-correct'); });
      }
      quizOptions.forEach(function (b) {
        if (b !== btn && !(b.dataset.answer === 'B')) b.classList.add('is-dim');
      });
      quizFeedback.textContent = correct
        ? '回答正确 · 凸为榫，凹为卯'
        : '正确答案是 B 榫头 · 凸出的部分为榫';
      toast(correct ? '回答正确' : '正确答案：B 榫头', correct ? '✓' : '!');
    });
  });

})();
