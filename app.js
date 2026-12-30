(() => {
  'use strict';

  const DATA_URL = 'data/102.json';
  const STORAGE_KEY = 'attakathur_ar_size';
  const THEME_KEY = 'attakathur_theme';
  const RECITER_KEY = 'attakathur_reciter';
  const DEFAULT_AR_SIZE = 2.6;
  const MIN_AR_SIZE = 1.6;
  const MAX_AR_SIZE = 4.2;
  const STEP = 0.2;
  const RECITERS = {
    alafasy: { label: 'Mishary Alafasy', folder: 'alafasy' },
    husary: { label: 'Mahmoud Khalil Al-Husary', folder: 'husary' },
    abdul_basit: { label: 'Abdul Basit (Murattal)', folder: 'abdul_basit' },
    minshawy: { label: 'Mohamed Siddiq Al-Minshawy', folder: 'minshawy' }
  };
  const DEFAULT_RECITER = 'alafasy';

  const versesEl = document.getElementById('verses');
  const btnPlayAll = document.getElementById('btn-play-all');
  const btnStop = document.getElementById('btn-stop');
  const btnSmaller = document.getElementById('btn-smaller');
  const btnBigger = document.getElementById('btn-bigger');
  const btnTheme = document.getElementById('btn-theme');
  const reciterSelect = document.getElementById('reciter');
  const hintEl = document.getElementById('hint');

  let verses = [];
  let currentIndex = -1; // 0-based
  let mode = 'idle'; // 'idle' | 'loop' | 'all'
  let isPaused = false;
  let arSize = DEFAULT_AR_SIZE;
  let currentReciter = DEFAULT_RECITER;

  const audio = new Audio();
  audio.preload = 'auto';

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function loadSize() {
    const saved = parseFloat(localStorage.getItem(STORAGE_KEY));
    if (!Number.isNaN(saved)) {
      arSize = clamp(saved, MIN_AR_SIZE, MAX_AR_SIZE);
    }
    applySize();
  }

  function applySize() {
    document.documentElement.style.setProperty('--ar-size', arSize.toFixed(2) + 'rem');
  }

  function saveSize() {
    localStorage.setItem(STORAGE_KEY, String(arSize.toFixed(2)));
  }

  function changeSize(delta) {
    arSize = clamp(Math.round((arSize + delta) * 100) / 100, MIN_AR_SIZE, MAX_AR_SIZE);
    applySize();
    saveSize();
  }

  function applyTheme(theme) {
    const night = theme === 'night';
    document.body.classList.toggle('night', night);
    btnTheme.textContent = night ? 'Mode jour' : 'Mode nuit';
    btnTheme.setAttribute('aria-pressed', night ? 'true' : 'false');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', night ? '#10241d' : '#0f3d2e');
  }

  function loadTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    applyTheme(saved === 'night' ? 'night' : 'day');
  }

  function toggleTheme() {
    const night = !document.body.classList.contains('night');
    localStorage.setItem(THEME_KEY, night ? 'night' : 'day');
    applyTheme(night ? 'night' : 'day');
  }

  function pad3(n) {
    return String(n).padStart(3, '0');
  }

  function audioSrc(index) {
    const rec = RECITERS[currentReciter] || RECITERS[DEFAULT_RECITER];
    return 'audio/' + rec.folder + '/102' + pad3(index + 1) + '.mp3';
  }

  function loadReciter() {
    const saved = localStorage.getItem(RECITER_KEY);
    currentReciter = (saved && RECITERS[saved]) ? saved : DEFAULT_RECITER;
    reciterSelect.value = currentReciter;
  }

  function setReciter(value) {
    if (!RECITERS[value] || value === currentReciter) return;
    currentReciter = value;
    localStorage.setItem(RECITER_KEY, currentReciter);
    // changer de récitateur = arrêt de la lecture
    stopAll();
    setHint('Récitateur : ' + RECITERS[currentReciter].label + '. Touchez un verset pour écouter.');
  }

  function setHint(text) {
    hintEl.textContent = text;
  }

  function clearPlaying() {
    const prev = versesEl.querySelector('.verse-card.playing');
    if (prev) {
      prev.classList.remove('playing');
      const st = prev.querySelector('.verse-status');
      if (st) st.textContent = '';
    }
  }

  function updateLoopButtons() {
    versesEl.querySelectorAll('.btn-loop').forEach((btn) => {
      const i = Number(btn.dataset.index);
      const active = mode === 'loop' && currentIndex === i && !audio.paused;
      btn.textContent = active ? 'Arrêter' : 'Répéter en boucle';
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function markPlaying(index, label) {
    clearPlaying();
    const card = versesEl.querySelector('[data-index="' + index + '"]');
    if (card) {
      card.classList.add('playing');
      const st = card.querySelector('.verse-status');
      if (st) st.textContent = label || 'En cours de lecture…';
      const rect = card.getBoundingClientRect();
      const out = rect.top < 90 || rect.bottom > (window.innerHeight - 30);
      if (out) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    updateLoopButtons();
  }

  function updatePlayAllButton() {
    const icon = btnPlayAll.querySelector('.btn-icon');
    const label = btnPlayAll.querySelector('.btn-label');
    if (mode === 'all' && !isPaused) {
      icon.textContent = '⏸';
      label.textContent = 'Pause';
      btnPlayAll.classList.add('playing');
      btnPlayAll.setAttribute('aria-pressed', 'true');
      btnStop.disabled = false;
    } else if (mode === 'all' && isPaused) {
      icon.textContent = '▶';
      label.textContent = 'Reprendre';
      btnPlayAll.classList.remove('playing');
      btnPlayAll.setAttribute('aria-pressed', 'true');
      btnStop.disabled = false;
    } else {
      icon.textContent = '▶';
      label.textContent = 'Toute la sourate';
      btnPlayAll.classList.remove('playing');
      btnPlayAll.setAttribute('aria-pressed', 'false');
      btnStop.disabled = (mode === 'idle');
    }
  }

  function stopAll(resetHint) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    currentIndex = -1;
    mode = 'idle';
    isPaused = false;
    clearPlaying();
    updatePlayAllButton();
    updateLoopButtons();
    if (resetHint !== false) {
      setHint('Touchez un verset pour l\'écouter une fois. Utilisez « Répéter en boucle » pour l\'apprendre.');
    }
  }

  function playIndex(index, playMode) {
    if (index < 0 || index >= verses.length) {
      stopAll();
      return;
    }
    currentIndex = index;
    mode = playMode;
    isPaused = false;
    const src = audioSrc(index);
    const abs = new URL(src, window.location.href).href;
    if (audio.src !== abs) {
      audio.src = src;
    }
    audio.currentTime = 0;
    const label = mode === 'loop' ? 'En boucle…' : (mode === 'all' ? 'Lecture en cours…' : 'Lecture du verset…');
    markPlaying(index, label);
    updatePlayAllButton();
    if (mode === 'loop') {
      setHint('Ce verset se répète. Touchez « Arrêter » ou un autre verset pour changer.');
    } else if (mode === 'all') {
      setHint('Lecture de la sourate complète. Vous pouvez mettre en pause ou arrêter.');
    } else {
      setHint('Lecture du verset une fois. Touchez « Répéter en boucle » pour le répéter.');
    }
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        const wasAll = mode === 'all';
        markPlaying(index, 'Impossible de lire l\'audio.');
        setHint('L\'audio n\'a pas pu être lu. Touchez encore une fois pour réessayer.');
        if (wasAll) {
          isPaused = true;
          updatePlayAllButton();
          updateLoopButtons();
        } else {
          // keep stopped state but leave hint
          audio.pause();
          currentIndex = -1;
          mode = 'idle';
          isPaused = false;
          clearPlaying();
          updatePlayAllButton();
          updateLoopButtons();
        }
      });
    }
  }

  function handleVerseClick(index) {
    if (mode === 'once' && currentIndex === index && !audio.paused) {
      stopAll();
      return;
    }
    playIndex(index, 'once');
  }

  function handleLoopClick(index) {
    if (mode === 'loop' && currentIndex === index && !audio.paused) {
      stopAll();
      return;
    }
    playIndex(index, 'loop');
  }

  function handlePlayAllClick() {
    if (mode === 'all' && !isPaused) {
      // pause
      audio.pause();
      isPaused = true;
      markPlaying(currentIndex, 'En pause');
      setHint('Lecture en pause. Appuyez sur « Reprendre » pour continuer.');
      updatePlayAllButton();
      return;
    }
    if (mode === 'all' && isPaused) {
      // resume
      isPaused = false;
      markPlaying(currentIndex, 'Lecture en cours…');
      setHint('Lecture de la sourate complète. Vous pouvez mettre en pause ou arrêter.');
      updatePlayAllButton();
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          isPaused = true;
          markPlaying(currentIndex, 'Impossible de lire l\'audio.');
          updatePlayAllButton();
        });
      }
      return;
    }
    // start from beginning
    playIndex(0, 'all');
  }

  function handleStopClick() {
    stopAll();
  }

  audio.addEventListener('ended', () => {
    if (mode === 'loop' && currentIndex >= 0) {
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return;
    }
    if (mode === 'all') {
      const next = currentIndex + 1;
      if (next < verses.length) {
        playIndex(next, 'all');
      } else {
        stopAll();
        setHint('La sourate est terminée. Touchez un verset pour le réécouter.');
      }
      return;
    }
    if (mode === 'once') {
      stopAll();
      setHint('Verset terminé. Touchez un verset pour le réécouter, ou « Répéter en boucle ».');
    }
  });

  audio.addEventListener('error', () => {
    if (mode === 'idle') return;
    const card = versesEl.querySelector('[data-index="' + currentIndex + '"]');
    if (card) {
      const st = card.querySelector('.verse-status');
      if (st) { st.textContent = 'Audio introuvable'; st.style.visibility = 'visible'; }
    }
    setHint('Impossible de charger l\'audio de ce verset. Vérifiez votre connexion.');
    if (mode === 'all') {
      isPaused = true;
      updatePlayAllButton();
    }
  });

  function render(data) {
    document.getElementById('surah-title-ar').textContent = data.title;
    document.getElementById('surah-name').textContent = data.name;
    document.getElementById('basmala').textContent = data.basmala;
    document.title = data.name + ' — ' + data.title;

    verses = Array.isArray(data.verses) ? data.verses : [];
    versesEl.innerHTML = '';

    verses.forEach((v, i) => {
      const card = document.createElement('article');
      card.className = 'verse-card';
      card.dataset.index = String(i);
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', 'Verset ' + (i + 1) + '. Touchez pour écouter en boucle.');

      const top = document.createElement('div');
      top.className = 'verse-top';

      const num = document.createElement('span');
      num.className = 'verse-num';
      num.textContent = String(i + 1);

      const status = document.createElement('span');
      status.className = 'verse-status';
      status.setAttribute('aria-live', 'polite');

      top.appendChild(num);
      top.appendChild(status);

      const ar = document.createElement('p');
      ar.className = 'verse-ar';
      ar.lang = 'ar';
      ar.dir = 'rtl';
      ar.textContent = v.ar;

      const tr = document.createElement('p');
      tr.className = 'verse-tr';
      tr.textContent = v.tr;

      const fr = document.createElement('p');
      fr.className = 'verse-fr';
      fr.textContent = v.fr;

      const actions = document.createElement('div');
      actions.className = 'verse-actions';
      const loopBtn = document.createElement('button');
      loopBtn.type = 'button';
      loopBtn.className = 'btn btn-loop';
      loopBtn.dataset.index = String(i);
      loopBtn.setAttribute('aria-pressed', 'false');
      loopBtn.textContent = 'Répéter en boucle';
      loopBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleLoopClick(i);
      });
      actions.appendChild(loopBtn);

      card.appendChild(top);
      card.appendChild(ar);
      card.appendChild(tr);
      card.appendChild(fr);
      card.appendChild(actions);

      card.addEventListener('click', () => handleVerseClick(i));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleVerseClick(i);
        }
      });

      versesEl.appendChild(card);
    });
  }

  async function loadData() {
    try {
      const res = await fetch(DATA_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      render(data);
    } catch (err) {
      versesEl.innerHTML = '<div class="error-msg">Impossible de charger la sourate. Vérifiez que le fichier <code>data/102.json</code> est présent.</div>';
      console.error(err);
    }
  }

  function registerSW() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js').catch((err) => {
          console.warn('Service worker non enregistré:', err);
        });
      });
    }
  }

  function init() {
    loadSize();
    loadTheme();
    loadReciter();
    btnSmaller.addEventListener('click', () => changeSize(-STEP));
    btnBigger.addEventListener('click', () => changeSize(STEP));
    btnTheme.addEventListener('click', toggleTheme);
    reciterSelect.addEventListener('change', (e) => setReciter(e.target.value));
    btnPlayAll.addEventListener('click', handlePlayAllClick);
    btnStop.addEventListener('click', handleStopClick);
    loadData();
    registerSW();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
