(function () {
  const STORAGE_THEME = 'masal_theme';
  const STORAGE_FONT = 'masal_font_step';
  const STORAGE_IOS_HINT = 'masal_ios_hint_dismissed';

  const THEMES = ['cream', 'sepia', 'night'];
  const THEME_LABELS = {
    cream: 'Krem',
    sepia: 'Sepya',
    night: 'Gece'
  };
  const THEME_META_COLORS = {
    cream: '#F8F4EC',
    sepia: '#EFE5D1',
    night: '#151412'
  };

  const FONT_SIZES = ['1.05rem', '1.18rem', '1.32rem', '1.48rem', '1.65rem'];

  const ICONS = {
    moon: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21.5 14.5a6.5 6.5 0 0 1-8.4-8.4 6.5 6.5 0 1 0 8.4 8.4Z"/>
      <path d="M9.5 24.5h12a4 4 0 0 0 .6-7.95 5.2 5.2 0 0 0-9.95-1.15A3.6 3.6 0 0 0 9.5 24.5Z"/>
    </svg>`,
    rain: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M9.5 18.5h13a4.2 4.2 0 0 0 .7-8.34 5.5 5.5 0 0 0-10.55-1.26A3.8 3.8 0 0 0 9.5 18.5Z"/>
      <path d="M11.5 22.5l-1 3"/>
      <path d="M16.5 22.5l-1 3.5"/>
      <path d="M21.5 22.5l-1 3"/>
    </svg>`,
    bee: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <ellipse cx="16" cy="18.5" rx="7.5" ry="5.5"/>
      <path d="M13 13.5v10"/>
      <path d="M18.5 13.3v10.4"/>
      <path d="M14.5 13C11.5 7.5 7 9.5 9.5 14"/>
      <path d="M17.5 13C20.5 7.5 25 9.5 22.5 14"/>
      <path d="M23.5 18.5h2"/>
      <circle cx="10.8" cy="17.6" r="0.7" fill="currentColor" stroke="none"/>
    </svg>`,
    rabbit: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12.5 14.5C11 10 11 5.5 13 5.5s2.5 4.2 2.2 8.5"/>
      <path d="M19.5 14.5C21 10 21 5.5 19 5.5s-2.5 4.2-2.2 8.5"/>
      <circle cx="16" cy="20" r="6.5"/>
      <circle cx="13.6" cy="19" r="0.75" fill="currentColor" stroke="none"/>
      <circle cx="18.4" cy="19" r="0.75" fill="currentColor" stroke="none"/>
      <path d="M15.2 21.3l.8.7.8-.7"/>
    </svg>`
  };

  let stories = typeof STORIES !== 'undefined' && Array.isArray(STORIES) ? STORIES : [];
  let currentTheme = loadTheme();
  let fontStep = loadFontStep();
  let activeStoryId = null;
  let wakeLock = null;
  let deferredInstallPrompt = null;
  let swRegistration = null;
  let lastSyncAt = 0;
  let syncInFlight = false;
  let toastTimer = null;

  const homeView = document.getElementById('homeView');
  const readerView = document.getElementById('readerView');
  const storyListEl = document.getElementById('storyList');
  const storyArticleEl = document.getElementById('storyArticle');
  const storyFooterNavEl = document.getElementById('storyFooterNav');
  const backBtn = document.getElementById('backBtn');
  const fontDecreaseBtn = document.getElementById('fontDecreaseBtn');
  const fontIncreaseBtn = document.getElementById('fontIncreaseBtn');
  const readerThemeBtn = document.getElementById('readerThemeBtn');
  const readerThemeLabel = document.getElementById('readerThemeLabel');
  const readingProgressBar = document.getElementById('readingProgressBar');
  const themeColorMeta = document.getElementById('themeColorMeta');
  const themeButtons = document.querySelectorAll('[data-set-theme]');
  const installAppBtn = document.getElementById('installAppBtn');
  const iosInstallHint = document.getElementById('iosInstallHint');
  const dismissIosHintBtn = document.getElementById('dismissIosHintBtn');
  const statusToast = document.getElementById('statusToast');

  function loadTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_THEME);
      if (saved && THEMES.includes(saved)) return saved;
    } catch (_) {}
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'night';
    }
    return 'cream';
  }

  function loadFontStep() {
    try {
      const saved = parseInt(localStorage.getItem(STORAGE_FONT), 10);
      if (!Number.isNaN(saved) && saved >= 0 && saved < FONT_SIZES.length) {
        return saved;
      }
    } catch (_) {}
    return 1;
  }

  function applyTheme(theme) {
    currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', THEME_META_COLORS[theme]);
    }

    themeButtons.forEach((btn) => {
      const isActive = btn.getAttribute('data-set-theme') === theme;
      btn.setAttribute('aria-pressed', String(isActive));
    });

    const nextTheme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    readerThemeLabel.textContent = THEME_LABELS[nextTheme];
    readerThemeBtn.setAttribute('aria-label', `Temayı ${THEME_LABELS[nextTheme]} yap`);

    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch (_) {}
  }

  function applyFontStep(step) {
    fontStep = Math.max(0, Math.min(FONT_SIZES.length - 1, step));
    document.documentElement.style.setProperty('--reading-size', FONT_SIZES[fontStep]);
    fontDecreaseBtn.disabled = fontStep === 0;
    fontIncreaseBtn.disabled = fontStep === FONT_SIZES.length - 1;

    try {
      localStorage.setItem(STORAGE_FONT, String(fontStep));
    } catch (_) {}
  }

  function showToast(message, options) {
    if (!statusToast) return;
    clearTimeout(toastTimer);
    statusToast.textContent = message;
    statusToast.hidden = false;
    statusToast.onclick = options && options.onClick ? options.onClick : () => {
      statusToast.hidden = true;
    };
    toastTimer = setTimeout(() => {
      statusToast.hidden = true;
    }, (options && options.duration) || 4000);
  }

  function escapeHtml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderLine(line) {
    const match = line.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    if (match && match[1].trim().length > 0) {
      const spoken = escapeHtml(match[1].trim());
      const cue = escapeHtml(match[2].trim());
      return `<span class="story-line">${spoken}<span class="parent-cue">${cue}</span></span>`;
    }
    return `<span class="story-line">${escapeHtml(line)}</span>`;
  }

  function renderStoryList() {
    storyListEl.innerHTML = stories.map((story) => `
      <button type="button" class="story-card" data-story-id="${story.id}">
        <div class="story-card-icon">${ICONS[story.icon] || ICONS.moon}</div>
        <div class="story-card-body">
          <div class="story-card-meta">
            <span class="story-badge">${escapeHtml(story.category)}</span>
            <span class="story-duration">${escapeHtml(story.duration)}</span>
          </div>
          <h2 class="story-card-title">${escapeHtml(story.title)}</h2>
          <p class="story-card-excerpt">${escapeHtml(story.excerpt)}</p>
        </div>
      </button>
    `).join('');

    storyListEl.querySelectorAll('.story-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-story-id');
        navigateToStory(id);
      });
    });
  }

  function renderStoryFooterNav(storyId) {
    const idx = stories.findIndex((s) => s.id === storyId);
    const prevStory = idx > 0 ? stories[idx - 1] : null;
    const nextStory = idx >= 0 && idx < stories.length - 1 ? stories[idx + 1] : null;

    let navHtml = '';
    if (prevStory) {
      navHtml += `
        <button type="button" class="footer-nav-btn" data-nav-story="${prevStory.id}">
          <span class="footer-nav-dir">← Önceki Hikaye</span>
          <span class="footer-nav-title">${escapeHtml(prevStory.title)}</span>
        </button>
      `;
    }
    if (nextStory) {
      navHtml += `
        <button type="button" class="footer-nav-btn footer-nav-btn--next" data-nav-story="${nextStory.id}">
          <span class="footer-nav-dir">Sonraki Hikaye →</span>
          <span class="footer-nav-title">${escapeHtml(nextStory.title)}</span>
        </button>
      `;
    }
    navHtml += `
      <button type="button" class="footer-nav-btn footer-nav-btn--full" id="bottomHomeBtn">
        Tüm Hikayelere Dön
      </button>
    `;

    storyFooterNavEl.classList.toggle('story-footer-nav--single', !(prevStory && nextStory));
    storyFooterNavEl.innerHTML = navHtml;

    storyFooterNavEl.querySelectorAll('[data-nav-story]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateToStory(btn.getAttribute('data-nav-story'));
      });
    });

    const bottomHomeBtn = document.getElementById('bottomHomeBtn');
    if (bottomHomeBtn) {
      bottomHomeBtn.addEventListener('click', navigateHome);
    }
  }

  function renderStory(story) {
    const tipHtml = story.tip
      ? `<aside class="reading-tip">
          <span class="reading-tip-label">Okuma Notu</span>
          ${escapeHtml(story.tip)}
        </aside>`
      : '';

    const paragraphsHtml = story.paragraphs
      .map((lines) => `<p class="story-paragraph">${lines.map(renderLine).join('')}</p>`)
      .join('');

    storyArticleEl.innerHTML = `
      <header class="story-header">
        <div class="story-emblem">${ICONS[story.icon] || ICONS.moon}</div>
        <span class="story-badge">${escapeHtml(story.category)}</span>
        <h1 class="story-title">${escapeHtml(story.title)}</h1>
      </header>
      ${tipHtml}
      <div class="story-body">
        ${paragraphsHtml}
      </div>
      <div class="story-end-mark" aria-hidden="true">
        <span class="story-end-dots">•••</span>
        <span>Hikaye bitti</span>
      </div>
    `;

    renderStoryFooterNav(story.id);
  }

  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
    } catch (_) {}
  }

  async function releaseWakeLock() {
    if (!wakeLock) return;
    try {
      await wakeLock.release();
    } catch (_) {}
    wakeLock = null;
  }

  function showStory(id) {
    const story = stories.find((s) => s.id === id);
    if (!story) {
      showHome();
      return;
    }

    activeStoryId = story.id;
    renderStory(story);
    document.title = `${story.title} — Masal Saati`;

    homeView.classList.add('view--hidden');
    homeView.setAttribute('aria-hidden', 'true');
    readerView.classList.remove('view--hidden');
    readerView.setAttribute('aria-hidden', 'false');

    window.scrollTo({ top: 0, behavior: 'instant' });
    updateReadingProgress();
    requestWakeLock();
  }

  function showHome() {
    activeStoryId = null;
    document.title = 'Masal Saati';

    readerView.classList.add('view--hidden');
    readerView.setAttribute('aria-hidden', 'true');
    homeView.classList.remove('view--hidden');
    homeView.setAttribute('aria-hidden', 'false');

    window.scrollTo({ top: 0, behavior: 'instant' });
    releaseWakeLock();
  }

  function navigateToStory(id) {
    const targetHash = `#hikaye/${id}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      showStory(id);
    }
  }

  function navigateHome() {
    if (window.location.hash) {
      history.pushState('', document.title, window.location.pathname + window.location.search);
    }
    showHome();
  }

  function handleRoute() {
    const hash = window.location.hash;
    if (hash.startsWith('#hikaye/')) {
      const id = decodeURIComponent(hash.slice('#hikaye/'.length));
      showStory(id);
    } else {
      showHome();
    }
  }

  function updateReadingProgress() {
    if (!activeStoryId) return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 100;
    readingProgressBar.style.width = `${pct}%`;
  }

  // Live story synchronization (ensures installed PWA always gets newly uploaded stories)
  function storiesSignature(list) {
    return JSON.stringify(list.map((s) => [s.id, s.title, s.paragraphs ? s.paragraphs.length : 0]));
  }

  function parseStoriesScript(code) {
    try {
      const parsed = new Function(`${code}\nreturn typeof STORIES !== 'undefined' ? STORIES : null;`)();
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch (_) {}
    return null;
  }

  async function syncStoriesFromNetwork(force) {
    if (syncInFlight || !navigator.onLine) return;
    const now = Date.now();
    if (!force && now - lastSyncAt < 20000) return;

    syncInFlight = true;
    lastSyncAt = now;
    try {
      const resp = await fetch(`./stories.js?sync=${now}`, { cache: 'no-store' });
      if (!resp.ok) return;
      const code = await resp.text();
      const freshStories = parseStoriesScript(code);
      if (!freshStories) return;

      if (storiesSignature(freshStories) !== storiesSignature(stories)) {
        const oldIds = new Set(stories.map((s) => s.id));
        const addedCount = freshStories.filter((s) => !oldIds.has(s.id)).length;
        stories = freshStories;
        renderStoryList();
        if (activeStoryId) {
          renderStoryFooterNav(activeStoryId);
        }

        const msg = addedCount > 0
          ? `${addedCount} yeni hikaye eklendi`
          : 'Hikayeler güncellendi';
        showToast(msg, {
          onClick: () => {
            statusToast.hidden = true;
            if (activeStoryId) navigateHome();
          }
        });
      }
    } catch (_) {
      // Offline or transient network error — keep showing cached stories silently
    } finally {
      syncInFlight = false;
    }
  }

  // PWA Service Worker & Install Support
  function isStandaloneMode() {
    return (
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );
  }

  function setupIosInstallHint() {
    if (!iosInstallHint || isStandaloneMode()) return;
    const ua = navigator.userAgent || '';
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (!isIos || !isSafari) return;

    try {
      if (localStorage.getItem(STORAGE_IOS_HINT) === '1') return;
    } catch (_) {}

    iosInstallHint.hidden = false;
    if (dismissIosHintBtn) {
      dismissIosHintBtn.addEventListener('click', () => {
        iosInstallHint.hidden = true;
        try {
          localStorage.setItem(STORAGE_IOS_HINT, '1');
        } catch (_) {}
      });
    }
  }

  function setupPwaInstall() {
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      if (installAppBtn && !isStandaloneMode()) {
        installAppBtn.hidden = false;
      }
    });

    if (installAppBtn) {
      installAppBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        installAppBtn.disabled = true;
        try {
          deferredInstallPrompt.prompt();
          const result = await deferredInstallPrompt.userChoice;
          if (result && result.outcome === 'accepted') {
            installAppBtn.hidden = true;
          }
        } catch (_) {} finally {
          deferredInstallPrompt = null;
          installAppBtn.disabled = false;
        }
      });
    }

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (installAppBtn) installAppBtn.hidden = true;
      if (iosInstallHint) iosInstallHint.hidden = true;
      showToast('Masal Saati uygulama olarak yüklendi');
    });

    setupIosInstallHint();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          swRegistration = reg;
        })
        .catch(() => {});
    });
  }

  // Event listeners
  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.getAttribute('data-set-theme'));
    });
  });

  readerThemeBtn.addEventListener('click', () => {
    const nextTheme = THEMES[(THEMES.indexOf(currentTheme) + 1) % THEMES.length];
    applyTheme(nextTheme);
  });

  fontDecreaseBtn.addEventListener('click', () => applyFontStep(fontStep - 1));
  fontIncreaseBtn.addEventListener('click', () => applyFontStep(fontStep + 1));
  backBtn.addEventListener('click', navigateHome);

  window.addEventListener('hashchange', handleRoute);
  window.addEventListener('scroll', updateReadingProgress, { passive: true });
  window.addEventListener('online', () => syncStoriesFromNetwork(true));
  window.addEventListener('pageshow', () => syncStoriesFromNetwork(false));
  window.addEventListener('focus', () => syncStoriesFromNetwork(false));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (activeStoryId) requestWakeLock();
      syncStoriesFromNetwork(false);
      if (swRegistration) {
        swRegistration.update().catch(() => {});
      }
    }
  });

  // Periodic background refresh while open
  setInterval(() => {
    if (document.visibilityState === 'visible') {
      syncStoriesFromNetwork(false);
    }
  }, 5 * 60 * 1000);

  // Init
  applyTheme(currentTheme);
  applyFontStep(fontStep);
  renderStoryList();
  handleRoute();
  setupPwaInstall();
  registerServiceWorker();
  setTimeout(() => syncStoriesFromNetwork(true), 1200);
})();
