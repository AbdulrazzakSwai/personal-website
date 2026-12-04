(function () {
  'use strict';

  const jsonCache = new Map();
  const jsonPending = new Map();
  let postsCache = null;
  let lastFocusedEl = null;
  let mobileDrawerApi = {
    open: () => {},
    close: () => {},
    isOpen: () => false,
    canOpen: () => false
  };

  function closeModalWithDrawerRestore({ modal, shouldReturnToDrawer, lastFocus, fallbackSelector }) {
    modal.hidden = true;
    if (shouldReturnToDrawer) {
      mobileDrawerApi.open();
      const drawerFocusTarget = (lastFocus && lastFocus.closest && lastFocus.closest('#mobile-drawer'))
        ? lastFocus
        : document.querySelector(fallbackSelector);
      drawerFocusTarget?.focus();
    } else {
      document.body.style.overflow = '';
      if (lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus();
      }
    }
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function fetchJson(path) {
    const cacheKey = path.startsWith('/') ? path : '/' + path;
    if (jsonCache.has(cacheKey)) return jsonCache.get(cacheKey);
    if (jsonPending.has(cacheKey)) return jsonPending.get(cacheKey);

    const filename = path.split('/').pop();
    const candidates = [...new Set([
      cacheKey,
      path,
      '/assets/json/' + filename,
      'assets/json/' + filename
    ])];

    const request = (async () => {
      for (const url of candidates) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            jsonCache.set(cacheKey, data);
            return data;
          }
        } catch (_) {}
      }
      throw new Error('Could not load JSON: ' + path);
    })();

    jsonPending.set(cacheKey, request);
    try {
      return await request;
    } finally {
      jsonPending.delete(cacheKey);
    }
  }

  function getStatValue(stats, label) {
    if (!Array.isArray(stats) || !label) return null;
    const entry = stats.find(s => s && s.label === label);
    if (!entry || entry.value === null || entry.value === undefined || entry.value === '') {
      return null;
    }
    return entry.value;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
      return new Intl.DateTimeFormat('en', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      }).format(new Date(dateStr + 'T00:00:00'));
    } catch (_) {
      return dateStr;
    }
  }

  function getOsIconClass(os) {
    if (!os) return 'fas fa-desktop';
    const lower = os.toLowerCase();
    if (lower.includes('window')) return 'fab fa-windows';
    if (lower.includes('linux')) return 'fab fa-linux';
    if (lower.includes('mac') || lower.includes('apple')) return 'fab fa-apple';
    if (lower.includes('android')) return 'fab fa-android';
    return 'fas fa-desktop';
  }

  function getDifficultyClass(diff) {
    if (!diff) return '';
    const lower = diff.toLowerCase().replace(/\s+/g, '-');
    if (lower.includes('very-easy')) return 'diff-very-easy';
    if (lower.includes('easy')) return 'diff-easy';
    if (lower.includes('medium')) return 'diff-medium';
    if (lower.includes('hard')) return 'diff-hard';
    if (lower.includes('insane')) return 'diff-insane';
    return '';
  }

  function getDomainClass(type) {
    const lower = (type || '').toLowerCase();
    if (lower.includes('artificial intelligence') || lower === 'ai') return 'chip-ai';
    if (lower.includes('offensive')) return 'chip-offensive';
    if (lower.includes('defensive')) return 'chip-defensive';
    if (lower.includes('programming')) return 'chip-programming';
    if (lower.includes('information technology') || lower === 'it') return 'chip-it';
    if (lower.includes('soft skills')) return 'chip-soft';
    if (lower.includes('grc')) return 'chip-grc';
    return 'chip-general';
  }

  async function getPostsData() {
    if (postsCache) return postsCache;
    const embedded = document.getElementById('jekyll-site-posts');
    if (embedded && embedded.textContent.trim()) {
      try {
        const parsed = JSON.parse(embedded.textContent);
        if (Array.isArray(parsed) && parsed.length) {
          postsCache = parsed.sort((a, b) => new Date(b.date) - new Date(a.date));
          return postsCache;
        }
      } catch (_) {}
    }

    try {
      const fetched = await fetchJson('/assets/json/blog/posts.json');
      if (Array.isArray(fetched)) {
        postsCache = fetched.sort((a, b) => new Date(b.date) - new Date(a.date));
        return postsCache;
      }
    } catch (_) {}

    postsCache = [];
    return postsCache;
  }

  function applyTheme(theme) {
    const normalized = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', normalized);
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      const icon = btn.querySelector('i');
      if (icon) icon.className = normalized === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
      btn.setAttribute('aria-pressed', normalized === 'light' ? 'true' : 'false');
      btn.setAttribute('title', normalized === 'dark' ? 'Switch to archival blueprint theme' : 'Switch to noir cyber dark theme');
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('theme', next);
    } catch (_) {}
    applyTheme(next);
    return next;
  }

  function initTheme() {
    let saved = 'dark';
    try {
      if (localStorage.getItem('theme') === 'light') saved = 'light';
    } catch (_) {}
    applyTheme(saved);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.addEventListener('click', toggleTheme);
  }

  function initAmbientGlow() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    let rafId = null;
    let nextX = '50%';
    let nextY = '18%';

    window.addEventListener('mousemove', (e) => {
      nextX = `${e.clientX}px`;
      nextY = `${e.clientY}px`;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        document.documentElement.style.setProperty('--mx', nextX);
        document.documentElement.style.setProperty('--my', nextY);
        rafId = null;
      });
    }, { passive: true });
  }

  function runCipherDecode(el, durationMs = 240) {
    const glyphs = '0123456789ABCDEF/_#';
    const original = el.dataset.cipherOriginal || el.textContent;
    el.dataset.cipherOriginal = original;
    if (el._cipherTimer) clearInterval(el._cipherTimer);

    const totalSteps = 10;
    const stepDelay = Math.max(18, Math.round(durationMs / totalSteps));
    let step = 0;

    el._cipherTimer = setInterval(() => {
      step++;
      if (step >= totalSteps) {
        clearInterval(el._cipherTimer);
        el._cipherTimer = null;
        el.textContent = original;
        return;
      }
      const revealCount = Math.floor((step / totalSteps) * original.length);
      el.textContent = original.split('').map((ch, idx) => {
        if (ch === ' ' || idx < revealCount) return ch;
        return glyphs[Math.floor(Math.random() * glyphs.length)];
      }).join('');
    }, stepDelay);
  }

  function initCipherLabels() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    document.querySelectorAll('[data-cipher]').forEach(el => {
      el.dataset.cipherOriginal = el.textContent;
      el.addEventListener('mouseenter', () => runCipherDecode(el, 220));
      el.addEventListener('mouseleave', () => {
        if (el._cipherTimer) {
          clearInterval(el._cipherTimer);
          el._cipherTimer = null;
        }
        el.textContent = el.dataset.cipherOriginal || el.textContent;
      });
    });

    const revealEls = Array.from(document.querySelectorAll('[data-cipher-reveal]'));
    if (!revealEls.length) return;

    const obs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const target = entry.target;
        obs.unobserve(target);
        runCipherDecode(target, 300);
      });
    }, { threshold: 0.3 });

    revealEls.forEach(el => obs.observe(el));
  }

  function initNavbar() {
    const toggle = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    const backdrop = document.getElementById('mobile-drawer-backdrop');

    function closeDrawer() {
      if (!drawer || !toggle) return;
      drawer.hidden = true;
      if (backdrop) backdrop.hidden = true;
      document.body.style.overflow = '';
      toggle.setAttribute('aria-expanded', 'false');
      const icon = toggle.querySelector('i');
      if (icon) icon.className = 'fas fa-bars';
    }

    function openDrawer() {
      if (!drawer || !toggle) return;
      drawer.hidden = false;
      if (backdrop) backdrop.hidden = false;
      document.body.style.overflow = 'hidden';
      toggle.setAttribute('aria-expanded', 'true');
      const icon = toggle.querySelector('i');
      if (icon) icon.className = 'fas fa-times';
    }

    mobileDrawerApi = {
      open: openDrawer,
      close: closeDrawer,
      isOpen: () => Boolean(drawer && !drawer.hidden),
      canOpen: () => Boolean(drawer && toggle && window.getComputedStyle(toggle).display !== 'none')
    };

    if (toggle && drawer) {
      toggle.addEventListener('click', () => {
        if (drawer.hidden) openDrawer();
        else closeDrawer();
      });

      drawer.querySelectorAll('a').forEach(el => {
        el.addEventListener('click', closeDrawer);
      });

      backdrop?.addEventListener('click', closeDrawer);

      document.addEventListener('click', (e) => {
        if (!drawer.hidden && !drawer.contains(e.target) && !toggle.contains(e.target)) {
          closeDrawer();
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !drawer.hidden) closeDrawer();
      });
    }

    // Dossier chapter scrollspy on portfolio page
    if (document.body.dataset.page === 'portfolio') {
      const chapters = Array.from(document.querySelectorAll('.monograph-stream section[id]'));
      const railLinks = Array.from(document.querySelectorAll('.dossier-nav a[data-chapter]'));

      const updateSpy = () => {
        const y = window.scrollY + 130;
        let activeId = chapters[0]?.id || 'hero';
        for (const ch of chapters) {
          if (ch.offsetTop <= y) activeId = ch.id;
        }
        railLinks.forEach(link => {
          link.classList.toggle('is-active', link.getAttribute('data-chapter') === activeId);
        });
      };

      window.addEventListener('scroll', updateSpy, { passive: true });
      updateSpy();
    }
  }

  function initScrollChrome() {
    const progress = document.querySelector('.scroll-progress');
    const backTop = document.getElementById('back-to-top');

    const update = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (progress) {
        const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
        progress.style.width = pct + '%';
      }
      if (backTop) {
        backTop.classList.toggle('is-visible', scrollTop > 320);
      }
    };

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();

    if (backTop) {
      backTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  function openLightbox({ src, alt, title, subtitle, caption, badge }) {
    const modal = document.getElementById('media-lightbox');
    if (!modal || !src) return;
    lastFocusedEl = document.activeElement;

    const img = document.getElementById('lightbox-img');
    const titleEl = document.getElementById('lightbox-title');
    const subEl = document.getElementById('lightbox-subtitle');
    const capEl = document.getElementById('lightbox-caption');
    const badgeEl = document.getElementById('lightbox-badge');
    const fullLink = document.getElementById('lightbox-full-link');

    if (img) {
      img.src = src;
      img.alt = alt || title || 'Preview';
    }
    if (titleEl) titleEl.textContent = title || 'Preview';
    if (subEl) subEl.textContent = subtitle || '';
    if (capEl) {
      capEl.textContent = caption || '';
      capEl.hidden = !caption;
    }
    if (badgeEl) {
      badgeEl.textContent = badge || '';
      badgeEl.hidden = !badge;
    }
    if (fullLink) fullLink.href = src;

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    document.getElementById('lightbox-close-btn')?.focus();
  }

  function closeLightbox() {
    const modal = document.getElementById('media-lightbox');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  function initLightbox() {
    const modal = document.getElementById('media-lightbox');
    if (!modal) return;
    document.getElementById('lightbox-close-btn')?.addEventListener('click', closeLightbox);
    document.getElementById('lightbox-done-btn')?.addEventListener('click', closeLightbox);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeLightbox();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) closeLightbox();
    });
  }

  function initShellDrawer() {
    const modal = document.getElementById('shell-modal');
    const outputEl = document.getElementById('shell-output');
    const inputEl = document.getElementById('shell-input');
    const closeBtn = document.getElementById('shell-close-btn');
    if (!modal || !outputEl || !inputEl) return;

    let initialized = false;
    let shellLastFocus = null;
    let returnToMobileDrawer = false;
    const history = [];
    let historyIdx = -1;

    function appendEntry(cmd, lines) {
      const entry = document.createElement('div');
      entry.className = 'shell-entry';

      const echo = document.createElement('div');
      echo.innerHTML = `<span class="shell-prompt">abdulrazzak@sec:~$</span> <span class="shell-cmd">${escapeHtml(cmd)}</span>`;
      entry.appendChild(echo);

      lines.forEach(line => {
        const row = document.createElement('div');
        row.className = `shell-line ${line.cls || ''}`;
        row.textContent = line.text;
        entry.appendChild(row);
      });

      outputEl.appendChild(entry);
      outputEl.scrollTop = outputEl.scrollHeight;
    }

    async function runCommand(rawCmd) {
      const cmd = rawCmd.trim();
      if (!cmd) return;
      history.unshift(cmd);
      historyIdx = -1;
      const lower = cmd.toLowerCase();

      if (lower === 'clear' || lower === 'cls') {
        outputEl.innerHTML = '';
        return;
      }

      if (lower === 'help') {
        appendEntry(cmd, [
          { text: 'Commands:', cls: 'is-accent' },
          { text: '  whoami     Role, focus, and academic standing' },
          { text: '  stats      Platform telemetry (HTB, THM, Certs, Articles)' },
          { text: '  certs      Verified & exam-pending certifications' },
          { text: '  projects   Security builds & responsible disclosures' },
          { text: '  latest     Recent publications from /blog/' },
          { text: '  socials    External profiles & lab links' },
          { text: '  roadmap    Open the 7-level Cybersecurity Learning Path' },
          { text: '  theme      Toggle light / dark theme' },
          { text: '  clear      Clear output' }
        ]);
        return;
      }

      if (lower === 'whoami') {
        const [about, education, highlights] = await Promise.all([
          fetchJson('/assets/json/about.json').catch(() => null),
          fetchJson('/assets/json/education.json').catch(() => null),
          fetchJson('/assets/json/highlights.json').catch(() => null)
        ]);
        const firstLine = about && about.text
          ? about.text.split(/<br\s*\/?>|\n/i)[0]
          : 'Junior Penetration Tester at Tatweer MEA | Offensive & AI Security.';
        const deg = education && education.degree;
        const headerLine = deg && deg.program
          ? `Abdulrazzak Swai — ${deg.program}${deg.grade ? ` · GPA ${deg.grade}` : ''}`
          : 'Abdulrazzak Swai — Offensive & AI Security';
        const highlightLine = Array.isArray(highlights) && highlights.length
          ? highlights.slice(0, 3).map(h => h.title).filter(Boolean).join(' · ')
          : '';
        const lines = [
          { text: headerLine, cls: 'is-accent' },
          { text: firstLine }
        ];
        if (highlightLine) {
          lines.push({ text: highlightLine, cls: 'is-muted' });
        }
        appendEntry(cmd, lines);
        return;
      }

      if (lower === 'stats') {
        const stats = await fetchJson('/assets/json/statistics.json').catch(() => []);
        appendEntry(cmd, [
          { text: '[TELEMETRY]', cls: 'is-accent' },
          ...stats.map(s => ({ text: `  ${String(s.value).padEnd(5, ' ')} ${s.label}` }))
        ]);
        return;
      }

      if (lower === 'certs') {
        const certs = await fetchJson('/assets/json/certifications.json').catch(() => []);
        const earned = certs.filter(c => c.finished === true || c.finished === 'true');
        const pending = certs.filter(c => c.finished === 'partial');
        appendEntry(cmd, [
          { text: `Verified (${earned.length}) · Exam-Pending (${pending.length}):`, cls: 'is-accent' },
          ...earned.map(c => ({ text: `  [VERIFIED] ${c.title}` })),
          ...pending.map(c => ({ text: `  [PENDING]  ${c.title}`, cls: 'is-warn' }))
        ]);
        return;
      }

      if (lower === 'projects') {
        const projects = await fetchJson('/assets/json/projects.json').catch(() => []);
        appendEntry(cmd, [
          { text: `Engineering & Disclosures (${projects.length}):`, cls: 'is-accent' },
          ...projects.map((p, i) => ({ text: `  0${i + 1}. ${p.title}` }))
        ]);
        return;
      }

      if (lower === 'latest') {
        const posts = await getPostsData();
        appendEntry(cmd, [
          { text: 'Latest Dispatches:', cls: 'is-accent' },
          ...posts.slice(0, 5).map(p => ({ text: `  [${p.date}] ${p.title}` }))
        ]);
        return;
      }

      if (lower === 'socials' || lower === 'contact') {
        appendEntry(cmd, [
          { text: 'Channels:', cls: 'is-accent' },
          { text: '  GitHub:         github.com/AbdulrazzakSwai' },
          { text: '  LinkedIn:       linkedin.com/in/abdulrazzakswai' },
          { text: '  Hack The Box:   app.hackthebox.com/public/users/2127139' },
          { text: '  TryHackMe:      tryhackme.com/p/AbdulrazzakSwai' },
          { text: '  CyberDefenders: cyberdefenders.org/p/AbdulrazzakSwai' }
        ]);
        return;
      }

      if (lower === 'roadmap') {
        appendEntry(cmd, [{ text: 'Navigating to /blog/ultimate-cybersecurity-path/ ...', cls: 'is-accent' }]);
        setTimeout(() => { window.location.href = '/blog/ultimate-cybersecurity-path/'; }, 250);
        return;
      }

      if (lower === 'theme') {
        const next = toggleTheme();
        appendEntry(cmd, [{ text: `Theme switched to ${next}.`, cls: 'is-accent' }]);
        return;
      }

      appendEntry(cmd, [{ text: `Unknown command "${cmd}". Type "help" for options.`, cls: 'is-warn' }]);
    }

    function openShell(options = {}) {
      returnToMobileDrawer = Boolean(options && options.returnToDrawer);
      shellLastFocus = document.activeElement;
      if (mobileDrawerApi.isOpen()) mobileDrawerApi.close();
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      if (!initialized) {
        initialized = true;
        appendEntry('cat status.txt', [
          { text: 'STATUS: ACTIVE // VAPT @ Tatweer MEA (Offensive & AI Security)', cls: 'is-accent' },
          { text: 'Type "help", "stats", "certs", or "latest" — or click a chip below.', cls: 'is-muted' }
        ]);
      }
      inputEl.focus();
    }

    function closeShell(options = {}) {
      if (modal.hidden) return;
      const { restoreDrawer = true } = options;
      const shouldReturnToDrawer = restoreDrawer && returnToMobileDrawer && mobileDrawerApi.canOpen();
      returnToMobileDrawer = false;
      closeModalWithDrawerRestore({
        modal,
        shouldReturnToDrawer,
        lastFocus: shellLastFocus,
        fallbackSelector: '#mobile-drawer [data-open-shell]'
      });
    }

    window.SiteCoreOpenShell = openShell;

    document.querySelectorAll('[data-open-shell]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openShell({ returnToDrawer: Boolean(btn.closest('#mobile-drawer')) });
      });
    });
    closeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeShell({ restoreDrawer: true });
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        e.stopPropagation();
        closeShell({ restoreDrawer: true });
      }
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = inputEl.value;
        inputEl.value = '';
        runCommand(val);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (history.length && historyIdx < history.length - 1) {
          historyIdx++;
          inputEl.value = history[historyIdx];
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (historyIdx > 0) {
          historyIdx--;
          inputEl.value = history[historyIdx];
        } else {
          historyIdx = -1;
          inputEl.value = '';
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeShell({ restoreDrawer: true });
      }
    });

    modal.querySelectorAll('[data-shell-cmd]').forEach(chip => {
      chip.addEventListener('click', () => {
        const cmd = chip.getAttribute('data-shell-cmd');
        if (cmd) runCommand(cmd);
      });
    });

    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;
      if (e.key === '`' && !typing && modal.hidden) {
        e.preventDefault();
        openShell();
      } else if (e.key === 'Escape' && !modal.hidden) {
        e.preventDefault();
        closeShell({ restoreDrawer: true });
      }
    });
  }

  function initCommandPalette() {
    const modal = document.getElementById('cmdk-modal');
    const input = document.getElementById('cmdk-input');
    const resultsEl = document.getElementById('cmdk-results');
    const countEl = document.getElementById('cmdk-count');
    const closeBtn = document.getElementById('cmdk-close-btn');
    if (!modal || !input || !resultsEl) return;

    let items = [];
    let filtered = [];
    let activeIdx = 0;
    let indexPromise = null;
    let cmdkLastFocus = null;
    let returnToMobileDrawer = false;

    const baseItems = [
      { group: 'Navigation', title: 'Index / Monograph Overview', meta: '/', icon: 'fas fa-book-open', url: '/' },
      { group: 'Navigation', title: 'Selected Writing', meta: '/#writing', icon: 'fas fa-feather-alt', url: '/#writing' },
      { group: 'Navigation', title: 'Projects & Disclosures', meta: '/#projects', icon: 'fas fa-code-branch', url: '/#projects' },
      { group: 'Navigation', title: 'Education & Honors', meta: '/#education', icon: 'fas fa-graduation-cap', url: '/#education' },
      { group: 'Navigation', title: 'Certifications & Courses', meta: '/#credentials', icon: 'fas fa-certificate', url: '/#credentials' },
      { group: 'Navigation', title: 'Blog Overview', meta: '/blog/', icon: 'fas fa-pen-nib', url: '/blog/' },
      { group: 'Navigation', title: 'Writeups Explorer (HTB & CyberDefenders)', meta: '/blog/writeups/', icon: 'fas fa-layer-group', url: '/blog/writeups/' },
      { group: 'Navigation', title: 'Cyber & AI Research', meta: '/blog/security-research/', icon: 'fas fa-microscope', url: '/blog/security-research/' },
      { group: 'Navigation', title: 'Certification Reviews', meta: '/blog/exam-reviews/', icon: 'fas fa-award', url: '/blog/exam-reviews/' },
      { group: 'Navigation', title: 'Ultimate Cybersecurity Learning Path', meta: '/blog/ultimate-cybersecurity-path/', icon: 'fas fa-route', url: '/blog/ultimate-cybersecurity-path/' },
      { group: 'Actions & Tools', title: 'Launch Interactive Cyber Shell (>_)', meta: 'Shortcut: `', icon: 'fas fa-terminal', action: (opts) => window.SiteCoreOpenShell?.(opts) },
      { group: 'Actions & Tools', title: 'Toggle Light / Dark Theme', meta: 'Action', icon: 'fas fa-adjust', action: () => toggleTheme() },
      { group: 'Actions & Tools', title: 'GitHub — AbdulrazzakSwai', meta: 'External', icon: 'fab fa-github', url: 'https://github.com/AbdulrazzakSwai', external: true },
      { group: 'Actions & Tools', title: 'LinkedIn — Abdulrazzak Swai', meta: 'External', icon: 'fab fa-linkedin-in', url: 'https://linkedin.com/in/abdulrazzakswai', external: true },
      { group: 'Actions & Tools', title: 'Hack The Box Profile', meta: 'External', icon: 'fas fa-cube', url: 'https://app.hackthebox.com/public/users/2127139', external: true },
      { group: 'Actions & Tools', title: 'TryHackMe Profile', meta: 'External', icon: 'fas fa-shield-alt', url: 'https://tryhackme.com/p/AbdulrazzakSwai', external: true },
      { group: 'Actions & Tools', title: 'CyberDefenders Profile', meta: 'External', icon: 'fas fa-fingerprint', url: 'https://cyberdefenders.org/p/AbdulrazzakSwai', external: true }
    ];

    function ensureIndex() {
      if (indexPromise) return indexPromise;
      indexPromise = (async () => {
        const [posts, stats, projects, certs] = await Promise.all([
          getPostsData(),
          fetchJson('/assets/json/statistics.json').catch(() => null),
          fetchJson('/assets/json/projects.json').catch(() => []),
          fetchJson('/assets/json/certifications.json').catch(() => [])
        ]);

        const completedCourses = getStatValue(stats, 'Completed Online Courses');
        const list = baseItems.map(item => {
          if (item.url === '/#credentials' && completedCourses !== null) {
            return {
              ...item,
              title: `Certifications & ${completedCourses} Course${Number(completedCourses) === 1 ? '' : 's'}`
            };
          }
          return { ...item };
        });

        if (Array.isArray(posts)) {
          posts.forEach(p => {
            const icon = p.category === 'security-research'
              ? 'fas fa-microscope'
              : (p.category === 'exam-reviews' ? 'fas fa-certificate' : 'fas fa-file-code');
            list.push({
              group: 'Publications',
              title: p.title,
              meta: [p.platform, p.difficulty, formatDate(p.date)].filter(Boolean).join(' · '),
              keywords: [p.category, p.platform, p.os, p.difficulty, ...(p.tags || [])].filter(Boolean).join(' '),
              icon,
              url: p.url || `/blog/${p.category}/${p.slug}/`
            });
          });
        }

        if (Array.isArray(projects)) {
          projects.forEach(pr => {
            list.push({
              group: 'Projects',
              title: pr.title,
              meta: (pr.skills || []).slice(0, 2).join(' · '),
              keywords: (pr.skills || []).join(' '),
              icon: 'fas fa-code-branch',
              url: '/#projects'
            });
          });
        }

        if (Array.isArray(certs)) {
          certs.forEach(c => {
            list.push({
              group: 'Certifications',
              title: c.title,
              meta: c.finished === 'partial' ? 'Exam Pending' : 'Verified',
              keywords: [c.provider, c.type].filter(Boolean).join(' '),
              icon: 'fas fa-certificate',
              url: '/#credentials'
            });
          });
        }

        items = list;
      })();
      return indexPromise;
    }

    function renderList() {
      const q = input.value.trim().toLowerCase();
      const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

      filtered = tokens.length
        ? items.filter(it => {
            const haystack = `${it.title} ${it.meta || ''} ${it.keywords || ''} ${it.group}`.toLowerCase();
            return tokens.every(t => haystack.includes(t));
          }).slice(0, 30)
        : items.filter(it => it.group === 'Navigation' || it.group === 'Actions & Tools' || it.group === 'Publications').slice(0, 15);

      if (activeIdx >= filtered.length) activeIdx = 0;

      if (countEl) {
        countEl.textContent = filtered.length ? `${filtered.length} match${filtered.length === 1 ? '' : 'es'}` : '0 matches';
      }

      if (!filtered.length) {
        resultsEl.innerHTML = `<div class="cmdk-empty">No matching pages, articles, or credentials for "${escapeHtml(input.value)}".</div>`;
        return;
      }

      let html = '';
      let lastGroup = '';
      filtered.forEach((item, idx) => {
        if (item.group !== lastGroup) {
          html += `<div class="cmdk-group-label">${escapeHtml(item.group)}</div>`;
          lastGroup = item.group;
        }
        html += `
          <button type="button" class="cmdk-item ${idx === activeIdx ? 'is-active' : ''}" data-cmdk-idx="${idx}" role="option" aria-selected="${idx === activeIdx}">
            <span class="cmdk-item-main">
              <span class="cmdk-item-icon"><i class="${escapeHtml(item.icon)}" aria-hidden="true"></i></span>
              <span class="cmdk-item-title">${escapeHtml(item.title)}</span>
            </span>
            <span class="cmdk-item-meta">${escapeHtml(item.meta || '')}</span>
          </button>
        `;
      });

      resultsEl.innerHTML = html;

      resultsEl.querySelectorAll('.cmdk-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-cmdk-idx'), 10);
          executeItem(filtered[idx]);
        });
      });
    }

    function executeItem(item) {
      if (!item) return;
      const wasFromDrawer = returnToMobileDrawer;
      closeCmdk({ restoreDrawer: false });
      if (typeof item.action === 'function') {
        item.action({ returnToDrawer: wasFromDrawer });
      } else if (item.external) {
        window.open(item.url, '_blank', 'noopener,noreferrer');
      } else if (item.url) {
        window.location.href = item.url;
      }
    }

    async function openCmdk(options = {}) {
      returnToMobileDrawer = Boolean(options && options.returnToDrawer);
      cmdkLastFocus = document.activeElement;
      if (mobileDrawerApi.isOpen()) mobileDrawerApi.close();
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      input.value = '';
      activeIdx = 0;
      resultsEl.innerHTML = `<div class="cmdk-empty">Indexing monograph...</div>`;
      await ensureIndex();
      if (!modal.hidden) {
        renderList();
        input.focus();
      }
    }

    function closeCmdk(options = {}) {
      if (modal.hidden) return;
      const { restoreDrawer = true } = options;
      const shouldReturnToDrawer = restoreDrawer && returnToMobileDrawer && mobileDrawerApi.canOpen();
      returnToMobileDrawer = false;
      closeModalWithDrawerRestore({
        modal,
        shouldReturnToDrawer,
        lastFocus: cmdkLastFocus,
        fallbackSelector: '#mobile-drawer [data-open-cmdk]'
      });
    }

    document.querySelectorAll('#cmdk-open-btn, [data-open-cmdk]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCmdk({ returnToDrawer: Boolean(btn.closest('#mobile-drawer')) });
      });
    });
    closeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeCmdk({ restoreDrawer: true });
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        e.stopPropagation();
        closeCmdk({ restoreDrawer: true });
      }
    });

    input.addEventListener('input', () => {
      activeIdx = 0;
      renderList();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx + 1) % filtered.length;
          renderList();
          resultsEl.querySelector('.cmdk-item.is-active')?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
          renderList();
          resultsEl.querySelector('.cmdk-item.is-active')?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        executeItem(filtered[activeIdx]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCmdk({ restoreDrawer: true });
      }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (modal.hidden) openCmdk();
        else closeCmdk();
        return;
      }

      const tag = document.activeElement ? document.activeElement.tagName : '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;
      if (e.key === '/' && !typing && modal.hidden) {
        e.preventDefault();
        openCmdk();
      } else if (e.key === 'Escape' && !modal.hidden) {
        e.preventDefault();
        closeCmdk({ restoreDrawer: true });
      }
    });
  }

  async function loadLastUpdated() {
    const el = document.getElementById('last-updated');
    if (!el) return;
    try {
      const data = await fetchJson('/assets/json/last-updated.json');
      if (data && data.date) {
        el.textContent = `Last updated on ${data.date}`;
      }
    } catch (_) {}
  }

  window.SiteCore = {
    escapeHtml,
    fetchJson,
    getStatValue,
    formatDate,
    getOsIconClass,
    getDifficultyClass,
    getDomainClass,
    getPostsData,
    toggleTheme,
    openLightbox,
    closeLightbox
  };

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initAmbientGlow();
    initCipherLabels();
    initNavbar();
    initScrollChrome();
    initLightbox();
    initShellDrawer();
    initCommandPalette();
    loadLastUpdated();
  });
})();
