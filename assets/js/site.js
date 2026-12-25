(function () {
  'use strict';

  const jsonCache = new Map();
  let postsCache = null;
  let scInstance = null;

  function escapeHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function fetchJson(path) {
    if (jsonCache.has(path)) return jsonCache.get(path);
    const res = await fetch(path);
    if (!res.ok) throw new Error('Failed to load ' + path);
    const data = await res.json();
    jsonCache.set(path, data);
    return data;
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

  function getPostsData() {
    if (postsCache) return postsCache;
    const el = document.getElementById('jekyll-site-posts');
    if (el && el.textContent.trim()) {
      try {
        const parsed = JSON.parse(el.textContent);
        if (Array.isArray(parsed)) {
          postsCache = parsed.sort((a, b) => new Date(b.date) - new Date(a.date));
          return postsCache;
        }
      } catch (_) {}
    }
    postsCache = [];
    return postsCache;
  }

  function cleanProvider(raw) {
    return String(raw || '').replace(/^by\s+/i, '').trim();
  }

  function cleanStatus(raw) {
    return String(raw || '').replace(/^[\u2705\u231B\s]+/, '').trim();
  }

  function isImageLink(url) {
    return /\.(png|jpe?g|webp|gif)$/i.test(String(url || ''));
  }

  function classifyProject(proj) {
    const hay = `${proj.title || ''} ${(proj.skills || []).join(' ')}`.toLowerCase();
    if (hay.includes('soc') || hay.includes('ollama')) return 'AI SOC PLATFORM';
    if (hay.includes('idor') || hay.includes('vulnerab')) return 'DISCLOSURE';
    if (hay.includes('curriculum')) return 'CURRICULUM';
    if (hay.includes('active directory')) return 'ENTERPRISE LAB';
    return 'SECURITY';
  }

  /* ------------------------------------------------------------------------
     Theme Toggle (Dark Obsidian default <-> Warm Stone Light)
     ------------------------------------------------------------------------ */
  function initTheme() {
    const btn = document.getElementById('theme-toggle');
    const sync = (theme) => {
      document.documentElement.setAttribute('data-theme', theme);
      if (btn) btn.setAttribute('aria-pressed', String(theme === 'dark'));
    };

    const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    sync(current);

    btn?.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      sync(next);
      try { localStorage.setItem('site_theme_v4', next); } catch (_) {}
      // Re-sync scrollcraft drift safely in light mode
      syncScrollCraftActs();
    });
  }

  /* ------------------------------------------------------------------------
     Header Overlay Scroll State & Mobile Menu
     ------------------------------------------------------------------------ */
  function initHeaderScroll() {
    const header = document.getElementById('site-header');
    if (!header || !header.classList.contains('site-header--overlay')) return;
    const update = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  function initMobileMenu() {
    const toggle = document.getElementById('mobile-menu-toggle');
    const menu = document.getElementById('mobile-menu');
    const backdrop = document.getElementById('mobile-menu-backdrop');
    if (!toggle || !menu || !backdrop) return;

    const close = () => {
      menu.hidden = true;
      backdrop.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    };

    const open = () => {
      menu.hidden = false;
      backdrop.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
    };

    toggle.addEventListener('click', () => (menu.hidden ? open() : close()));
    backdrop.addEventListener('click', close);
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) close(); });
    window.addEventListener('resize', () => { if (window.innerWidth > 720 && !menu.hidden) close(); });
  }

  /* ------------------------------------------------------------------------
     ScrollCraft Engine Lifecycle (Responsive desktop pin/pan vs mobile flow)
     ------------------------------------------------------------------------ */
  let lastIsDesktop = null;

  function applyResponsiveActs() {
    const isDesktop = window.innerWidth >= 960;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    document.querySelectorAll('[data-sc-desktop-act]').forEach(el => {
      el.setAttribute('data-sc-act', isDesktop ? el.getAttribute('data-sc-desktop-act') : 'flow');
    });

    // In light mode, prevent dark drift tokens from tinting the Warm Stone page canvas
    document.querySelectorAll('[data-sc-drift], [data-dark-drift]').forEach(el => {
      if (!el.hasAttribute('data-dark-drift')) {
        el.setAttribute('data-dark-drift', el.getAttribute('data-sc-drift') || '');
      }
      if (isLight) {
        el.removeAttribute('data-sc-drift');
      } else {
        const d = el.getAttribute('data-dark-drift');
        if (d) el.setAttribute('data-sc-drift', d);
      }
    });

    if (isLight) {
      document.documentElement.style.removeProperty('--sc-canvas');
      document.body.style.backgroundColor = '';
    }
    return isDesktop;
  }

  function syncScrollCraftActs() {
    if (!window.ScrollCraft || typeof window.ScrollCraft.mount !== 'function') return;
    if (scInstance && typeof scInstance.destroy === 'function') {
      scInstance.destroy();
      scInstance = null;
    }
    lastIsDesktop = applyResponsiveActs();
    scInstance = window.ScrollCraft.mount();
  }

  function initScrollCraft() {
    if (!window.ScrollCraft) return;
    syncScrollCraftActs();
    window.addEventListener('resize', () => {
      const nowDesktop = window.innerWidth >= 960;
      if (nowDesktop !== lastIsDesktop) {
        syncScrollCraftActs();
      }
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     Signature Move: Scroll-Drawn Architectural Elevation Sightline
     ------------------------------------------------------------------------ */
  function initSightline() {
    const rail = document.querySelector('[data-sc-sightline]');
    const stroke = document.getElementById('sightline-stroke');
    const aperture = document.getElementById('sightline-aperture');
    if (!rail || !stroke) return;

    const totalLen = 184;
    const ticks = Array.from(rail.querySelectorAll('.sightline-tick[data-sight-target]'));
    const targets = ticks.map(btn => ({
      btn,
      id: btn.getAttribute('data-sight-target'),
      el: document.getElementById(btn.getAttribute('data-sight-target'))
    })).filter(x => x.el);

    const jumpTo = (id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const behavior = reduce ? 'auto' : 'smooth';
      const rect = el.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      if (id === 'hero') {
        window.scrollTo({ top: 0, behavior });
      } else {
        window.scrollTo({ top: Math.max(0, top - 72), behavior });
      }
    };

    ticks.forEach(btn => {
      btn.addEventListener('click', () => jumpTo(btn.getAttribute('data-sight-target')));
    });

    document.querySelectorAll('a[href^="#"]').forEach(a => {
      const id = (a.getAttribute('href') || '').slice(1);
      if (!id || !document.getElementById(id)) return;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        jumpTo(id);
      });
    });

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const p = Math.max(0, Math.min(1, (window.scrollY || 0) / max));
      stroke.setAttribute('stroke-dashoffset', (totalLen * (1 - p)).toFixed(2));
      if (aperture) aperture.classList.toggle('is-resolved', p > 0.9);

      const probe = (window.scrollY || 0) + window.innerHeight * 0.35;
      let activeIdx = 0;
      targets.forEach((t, idx) => {
        const top = t.el.getBoundingClientRect().top + window.scrollY;
        if (probe >= top - 40) activeIdx = idx;
      });
      if (p > 0.93) activeIdx = targets.length - 1;

      targets.forEach((t, idx) => {
        t.btn.classList.toggle('is-active', idx === activeIdx);
        t.btn.classList.toggle('is-passed', idx < activeIdx);
      });
    };

    const schedule = () => { if (!rafId) rafId = requestAnimationFrame(update); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------------
     Lightbox Modal
     ------------------------------------------------------------------------ */
  let openLightbox = () => {};

  function initLightbox() {
    const modal = document.getElementById('media-lightbox');
    const img = document.getElementById('lightbox-img');
    const titleEl = document.getElementById('lightbox-title');
    const subEl = document.getElementById('lightbox-subtitle');
    const capEl = document.getElementById('lightbox-caption');
    const fullLink = document.getElementById('lightbox-full-link');
    const closeBtn = document.getElementById('lightbox-close-btn');
    const doneBtn = document.getElementById('lightbox-done-btn');
    if (!modal || !img) return;

    let lastFocus = null;

    const close = () => {
      modal.hidden = true;
      document.body.style.overflow = '';
      lastFocus?.focus?.();
    };

    openLightbox = ({ src, fullSrc, alt, title, subtitle, caption }) => {
      if (!src) return;
      lastFocus = document.activeElement;
      img.src = src;
      img.alt = alt || title || 'Preview';
      if (titleEl) titleEl.textContent = title || 'Preview';
      if (subEl) subEl.textContent = subtitle || '';
      if (capEl) {
        capEl.textContent = caption || '';
        capEl.hidden = !caption;
      }
      if (fullLink) fullLink.href = fullSrc || src;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      closeBtn?.focus();
    };

    closeBtn?.addEventListener('click', close);
    doneBtn?.addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) close(); });
  }

  function formatPostMeta(post) {
    const providerDiff = [post.platform, post.difficulty].filter(Boolean).join(' / ');
    if (providerDiff) return providerDiff;
    return post.category === 'exam-reviews' ? 'Cert Review' : 'Writeup';
  }

  async function initLastUpdated() {
    const el = document.getElementById('last-updated');
    if (!el) return;
    try {
      const data = await fetchJson('/assets/json/last-updated.json');
      if (data && data.date) el.textContent = `Updated ${data.date}`;
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     Homepage ScrollCraft Hydration (awaited before ScrollCraft.init!)
     ------------------------------------------------------------------------ */
  async function initHomePage() {
    const bioEl = document.getElementById('home-bio');
    const railEl = document.getElementById('work-pan-rail');
    const writingEl = document.getElementById('home-writing-list');
    if (!bioEl && !railEl && !writingEl) return;

    const jobs = [];

    if (bioEl) {
      jobs.push(fetchJson('/assets/json/about.json').then(about => {
        if (about && about.text) {
          const first = about.text.split(/<br\s*\/?>|\n/i).map(s => s.trim()).filter(Boolean)[0];
          if (first) bioEl.textContent = first;
        }
      }).catch(() => {}));
    }

    if (railEl) {
      jobs.push(fetchJson('/assets/json/projects.json').then(projects => {
        if (!Array.isArray(projects)) return;
        const intro = railEl.querySelector('.work-intro-plate');
        railEl.innerHTML = '';
        if (intro) railEl.appendChild(intro);

        projects.forEach(p => {
          const cat = classifyProject(p);
          const skills = Array.isArray(p.skills) ? p.skills.slice(0, 5).join(' · ') : '';
          const links = Array.isArray(p.links) && p.links.length
            ? p.links.map(l => `<a href="${escapeHtml(l.link)}" target="_blank" rel="noopener noreferrer" class="editorial-link">${escapeHtml(l.title)} ↗</a>`).join('')
            : '<span class="mono muted" style="font-size:0.74rem;">Privately coordinated disclosure</span>';

          const card = document.createElement('article');
          card.className = 'work-plate-card';
          card.innerHTML = `
            <div>
              <span class="work-plate-cat">${escapeHtml(cat)}</span>
              <h3 class="work-plate-title">${escapeHtml(p.title)}</h3>
              <p class="work-plate-desc">${escapeHtml(p.description)}</p>
            </div>
            <div class="work-plate-foot">
              <div class="work-plate-stack">${escapeHtml(skills)}</div>
              <div class="work-plate-links">${links}</div>
            </div>
          `;
          railEl.appendChild(card);
        });

        const outro = document.createElement('div');
        outro.className = 'work-outro-plate';
        outro.innerHTML = `
          <div>
            <span class="work-plate-cat">SOURCE &amp; LABS</span>
            <h3 class="work-outro-title" style="margin-top:0.75rem;">Public Repositories &amp; Writeups</h3>
            <p class="work-plate-desc">Inspect local AI security tools, source code, and 33 hands-on technical walkthroughs.</p>
          </div>
          <div style="margin-top:1.5rem; display:flex; flex-direction:column; gap:0.75rem; align-items:flex-start;">
            <a href="https://github.com/AbdulrazzakSwai?tab=repositories" target="_blank" rel="noopener noreferrer" class="btn btn-accent">Open GitHub ↗</a>
            <a href="/blog/" class="editorial-link editorial-link--muted">Browse Blog Archive →</a>
          </div>
        `;
        railEl.appendChild(outro);
      }).catch(() => {}));
    }

    if (writingEl) {
      const posts = getPostsData().slice(0, 5);
      writingEl.innerHTML = posts.map(post => {
        const label = formatPostMeta(post);
        return `
          <a href="${escapeHtml(post.url)}" class="ledger-row">
            <span class="ledger-date">${escapeHtml(formatDate(post.date))}</span>
            <span class="ledger-title">${escapeHtml(post.title)}</span>
            <span class="ledger-meta">${escapeHtml(label)}</span>
          </a>
        `;
      }).join('');
    }

    await Promise.all(jobs);
  }

  /* ------------------------------------------------------------------------
     Dedicated Work, Credentials, Radar, Blog, Article & Roadmap Pages
     ------------------------------------------------------------------------ */
  async function initWorkPage() {
    const listEl = document.getElementById('work-full-list');
    const statsEl = document.getElementById('work-metrics');
    if (!listEl && !statsEl) return;

    if (listEl) {
      try {
        const projects = await fetchJson('/assets/json/projects.json');
        if (Array.isArray(projects)) {
          listEl.innerHTML = projects.map(p => {
            const skills = Array.isArray(p.skills) ? p.skills.join(' · ') : '';
            const links = Array.isArray(p.links) && p.links.length
              ? p.links.map(l => `<a href="${escapeHtml(l.link)}" target="_blank" rel="noopener noreferrer" class="inline-link">${escapeHtml(l.title)} ↗</a>`).join('')
              : '<span class="mono muted" style="font-size:0.78rem;">Privately coordinated disclosure</span>';
            return `
              <article class="work-entry">
                <h2 class="work-entry-title">${escapeHtml(p.title)}</h2>
                <p class="work-entry-desc">${escapeHtml(p.description)}</p>
                ${skills ? `<div class="work-entry-skills">${escapeHtml(skills)}</div>` : ''}
                <div class="work-entry-links">${links}</div>
              </article>
            `;
          }).join('');
        }
      } catch (_) {}
    }

    if (statsEl) {
      try {
        const stats = await fetchJson('/assets/json/statistics.json');
        if (Array.isArray(stats)) {
          const picked = [
            ['Rooted Hack The Box Labs', 'HTB Labs'],
            ['Solved TryHackMe Rooms', 'THM Rooms'],
            ['Investigated CyberDefenders Incidents', 'CyberDefenders'],
            ['Completed Online Courses', 'Courses']
          ].map(([k, l]) => {
            const f = stats.find(s => s.label === k);
            return f ? { value: f.value, label: l } : null;
          }).filter(Boolean);

          statsEl.innerHTML = picked.map(it => `
            <div class="metric-cell">
              <span class="metric-val">${escapeHtml(it.value)}</span>
              <span class="metric-label">${escapeHtml(it.label)}</span>
            </div>
          `).join('');
        }
      } catch (_) {}
    }
  }

  async function initCredentialsPage() {
    const eduEl = document.getElementById('edu-container');
    const hlEl = document.getElementById('highlights-container');
    const certListEl = document.getElementById('certs-list');
    const courseListEl = document.getElementById('courses-list');
    if (!eduEl && !hlEl && !certListEl && !courseListEl) return;

    if (eduEl) {
      try {
        const edu = await fetchJson('/assets/json/education.json');
        const d = edu && edu.degree;
        if (d) {
          eduEl.innerHTML = `
            <div class="edu-block">
              <div>
                <div class="edu-school">${escapeHtml(d.institution)}</div>
                <div class="edu-degree">${escapeHtml(d.program)}</div>
                <div class="edu-meta">${escapeHtml(d.period)} · GPA ${escapeHtml(d.grade)} · ${escapeHtml(d.honors)}</div>
              </div>
              ${d.certificate && d.certificate.image
                ? '<button type="button" class="btn btn-secondary btn-sm" id="view-degree-btn">View Certificate</button>'
                : ''}
            </div>
          `;
          const degreePreview = '/assets/images/education/Bach-Degree-Certificate-preview.jpg';
          document.getElementById('view-degree-btn')?.addEventListener('click', () => {
            openLightbox({
              src: degreePreview,
              fullSrc: d.certificate.image,
              alt: d.certificate.title,
              title: d.program,
              subtitle: `${d.institution} · ${d.period}`,
              caption: d.certificate.description
            });
          });
        }
      } catch (_) {}
    }

    if (hlEl) {
      try {
        const list = await fetchJson('/assets/json/highlights.json');
        if (Array.isArray(list)) {
          hlEl.innerHTML = list.map(h => `
            <div class="highlight-row">
              <div class="highlight-title">${escapeHtml(h.title)}</div>
              <div class="highlight-desc">${escapeHtml(h.description)}</div>
            </div>
          `).join('');
        }
      } catch (_) {}
    }

    const tabCerts = document.getElementById('tab-certs');
    const tabCourses = document.getElementById('tab-courses');
    const panelCerts = document.getElementById('panel-certs');
    const panelCourses = document.getElementById('panel-courses');

    const switchTab = (name) => {
      const isCerts = name === 'certs';
      tabCerts?.classList.toggle('is-active', isCerts);
      tabCourses?.classList.toggle('is-active', !isCerts);
      tabCerts?.setAttribute('aria-selected', String(isCerts));
      tabCourses?.setAttribute('aria-selected', String(!isCerts));
      if (panelCerts) panelCerts.hidden = !isCerts;
      if (panelCourses) panelCourses.hidden = isCerts;
      scInstance?.layout?.();
    };

    tabCerts?.addEventListener('click', () => switchTab('certs'));
    tabCourses?.addEventListener('click', () => switchTab('courses'));

    if (certListEl) {
      try {
        const certs = await fetchJson('/assets/json/certifications.json');
        const countBadge = document.getElementById('certs-tab-count');
        const searchEl = document.getElementById('cert-search');
        const statusEl = document.getElementById('cert-status');
        const countLine = document.getElementById('certs-count-line');
        const pagerEl = document.getElementById('certs-pager');
        if (countBadge) countBadge.textContent = String(certs.length);
        let showAllCerts = false;

        const renderCerts = () => {
          const q = (searchEl?.value || '').trim().toLowerCase();
          const st = statusEl?.value || 'all';
          const items = certs.filter(c => {
            const verified = c.finished === true || c.finished === 'true';
            if (st === 'verified' && !verified) return false;
            if (st === 'pending' && verified) return false;
            if (q && !`${c.title} ${c.provider} ${c.type} ${c.status}`.toLowerCase().includes(q)) return false;
            return true;
          });

          const isFiltered = Boolean(q || st !== 'all');
          const visible = (showAllCerts || isFiltered) ? items : items.slice(0, 6);

          if (countLine) countLine.textContent = `Showing ${visible.length} of ${items.length} certifications`;
          if (!visible.length) {
            certListEl.innerHTML = '<div class="empty-state">No matching certifications.</div>';
            if (pagerEl) pagerEl.innerHTML = '';
            return;
          }

          certListEl.innerHTML = visible.map(c => {
            const verified = c.finished === true || c.finished === 'true';
            const dotCls = verified ? 'status-dot--verified' : 'status-dot--pending';
            const statusText = cleanStatus(c.status);
            const proofLabel = verified ? 'Verify ↗' : 'Verify path ↗';
            return `
              <div class="cred-row">
                <div>
                  <div class="cred-title">${escapeHtml(c.title)}</div>
                  <div class="cred-sub">
                    <span>${escapeHtml(cleanProvider(c.provider))}</span>
                    <span>&middot;</span>
                    <span>${escapeHtml(c.type || '')}</span>
                    <span>&middot;</span>
                    <span><span class="status-dot ${dotCls}" aria-hidden="true"></span>${escapeHtml(statusText)}</span>
                  </div>
                </div>
                <div class="cred-links">
                  ${c.detailsLink ? `<a href="${escapeHtml(c.detailsLink)}" target="_blank" rel="noopener noreferrer" class="text-link">Details ↗</a>` : ''}
                  ${c.proofLink ? `<a href="${escapeHtml(c.proofLink)}" target="_blank" rel="noopener noreferrer" class="text-link">${proofLabel}</a>` : ''}
                </div>
              </div>
            `;
          }).join('');

          if (pagerEl) {
            if (!isFiltered && items.length > 6) {
              pagerEl.innerHTML = `<button type="button" class="btn btn-secondary btn-sm" id="toggle-certs-btn">${showAllCerts ? 'Show fewer' : `Show all ${items.length} certifications`}</button>`;
              document.getElementById('toggle-certs-btn')?.addEventListener('click', () => {
                showAllCerts = !showAllCerts;
                renderCerts();
                scInstance?.layout?.();
              });
            } else {
              pagerEl.innerHTML = '';
            }
          }
        };

        searchEl?.addEventListener('input', () => { renderCerts(); scInstance?.layout?.(); });
        statusEl?.addEventListener('change', () => { renderCerts(); scInstance?.layout?.(); });
        document.getElementById('cert-reset')?.addEventListener('click', () => {
          if (searchEl) searchEl.value = '';
          if (statusEl) statusEl.value = 'all';
          showAllCerts = false;
          renderCerts();
          scInstance?.layout?.();
        });
        renderCerts();
      } catch (_) {}
    }

    if (courseListEl) {
      try {
        const courses = await fetchJson('/assets/json/courses.json');
        const countBadge = document.getElementById('courses-tab-count');
        const searchEl = document.getElementById('course-search');
        const domainEl = document.getElementById('course-domain');
        const providerEl = document.getElementById('course-provider');
        const countLine = document.getElementById('courses-count-line');
        const pagerEl = document.getElementById('courses-pager');
        if (countBadge) countBadge.textContent = String(courses.length);

        const domains = [...new Set(courses.map(c => c.type).filter(Boolean))].sort();
        const providers = [...new Set(courses.map(c => cleanProvider(c.provider)).filter(Boolean))].sort();
        if (domainEl) domainEl.innerHTML = '<option value="all">All Domains</option>' + domains.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
        if (providerEl) providerEl.innerHTML = '<option value="all">All Providers</option>' + providers.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');

        let limit = 12;
        const renderCourses = () => {
          const q = (searchEl?.value || '').trim().toLowerCase();
          const dom = domainEl?.value || 'all';
          const prov = providerEl?.value || 'all';
          const items = courses.filter(c => {
            if (dom !== 'all' && c.type !== dom) return false;
            if (prov !== 'all' && cleanProvider(c.provider) !== prov) return false;
            if (q && !`${c.title} ${c.provider} ${c.type}`.toLowerCase().includes(q)) return false;
            return true;
          });

          const visible = items.slice(0, limit);
          if (countLine) countLine.textContent = `Showing ${visible.length} of ${items.length} courses`;
          if (!visible.length) {
            courseListEl.innerHTML = '<div class="empty-state">No matching courses.</div>';
            if (pagerEl) pagerEl.innerHTML = '';
            return;
          }

          courseListEl.innerHTML = visible.map(c => {
            const isImg = isImageLink(c.certificateLink);
            const certControl = c.certificateLink
              ? (isImg
                ? `<button type="button" class="text-link" data-course-img="${escapeHtml(c.certificateLink)}" data-course-title="${escapeHtml(c.title)}" data-course-sub="${escapeHtml(cleanProvider(c.provider))}">Certificate</button>`
                : `<a href="${escapeHtml(c.certificateLink)}" target="_blank" rel="noopener noreferrer" class="text-link">Certificate ↗</a>`)
              : '';
            return `
              <div class="cred-row">
                <div>
                  <div class="cred-title">${escapeHtml(c.title)}</div>
                  <div class="cred-sub">
                    <span>${escapeHtml(cleanProvider(c.provider))}</span>
                    <span>&middot;</span>
                    <span>${escapeHtml(c.type || '')}</span>
                  </div>
                </div>
                <div class="cred-links">
                  ${c.detailsLink ? `<a href="${escapeHtml(c.detailsLink)}" target="_blank" rel="noopener noreferrer" class="text-link">Course ↗</a>` : ''}
                  ${certControl}
                </div>
              </div>
            `;
          }).join('');

          courseListEl.querySelectorAll('[data-course-img]').forEach(btn => {
            btn.addEventListener('click', () => {
              openLightbox({
                src: btn.getAttribute('data-course-img'),
                title: btn.getAttribute('data-course-title'),
                subtitle: btn.getAttribute('data-course-sub')
              });
            });
          });

          if (pagerEl) {
            if (items.length > limit) {
              pagerEl.innerHTML = `<button type="button" class="btn btn-secondary btn-sm" id="load-more-courses">Show more (${items.length - limit} remaining)</button>`;
              document.getElementById('load-more-courses')?.addEventListener('click', () => { limit += 25; renderCourses(); scInstance?.layout?.(); });
            } else {
              pagerEl.innerHTML = '';
            }
          }
        };

        searchEl?.addEventListener('input', () => { limit = 12; renderCourses(); scInstance?.layout?.(); });
        domainEl?.addEventListener('change', () => { limit = 12; renderCourses(); scInstance?.layout?.(); });
        providerEl?.addEventListener('change', () => { limit = 12; renderCourses(); scInstance?.layout?.(); });
        document.getElementById('course-reset')?.addEventListener('click', () => {
          if (searchEl) searchEl.value = '';
          if (domainEl) domainEl.value = 'all';
          if (providerEl) providerEl.value = 'all';
          limit = 12;
          renderCourses();
          scInstance?.layout?.();
        });
        renderCourses();
      } catch (_) {}
    }
  }

  function initRadarPage() {
    const bar = document.getElementById('radar-tabs');
    const wrap = document.getElementById('radar-groups');
    if (!bar || !wrap) return;

    const btns = Array.from(bar.querySelectorAll('[data-radar-filter]'));
    const groups = Array.from(wrap.querySelectorAll('[data-radar-group]'));

    // Compute counts dynamically from the actual DOM sources
    let total = 0;
    groups.forEach(g => {
      const gid = g.getAttribute('data-radar-group');
      const count = g.querySelectorAll('.radar-row').length;
      total += count;
      const badge = bar.querySelector(`[data-radar-count="${gid}"]`);
      if (badge) badge.textContent = String(count);
    });
    const allBadge = bar.querySelector('[data-radar-count="all"]');
    if (allBadge) allBadge.textContent = String(total);

    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        const filter = btn.getAttribute('data-radar-filter') || 'all';
        btns.forEach(b => {
          const on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        groups.forEach(g => {
          const gid = g.getAttribute('data-radar-group');
          g.hidden = filter !== 'all' && gid !== filter;
        });
        scInstance?.layout?.();
      });
    });
  }

  function initBlogPages() {
    const section = document.querySelector('[data-blog-list]');
    if (!section) return;
    const mode = section.getAttribute('data-blog-list');
    const allPosts = getPostsData();
    const urlTag = new URLSearchParams(window.location.search).get('tag') || 'all';

    if (mode === 'all') {
      const searchEl = document.getElementById('blog-search');
      const countEl = document.getElementById('blog-count');
      const listEl = document.getElementById('blog-posts-list');
      const render = () => {
        const q = (searchEl?.value || '').trim().toLowerCase();
        const items = allPosts.filter(p => !q || `${p.title} ${p.platform || ''} ${p.os || ''} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q));
        if (countEl) countEl.textContent = `${items.length} publication${items.length === 1 ? '' : 's'}`;
        if (!listEl) return;
        if (!items.length) {
          listEl.innerHTML = '<div class="empty-state">No matching publications.</div>';
          return;
        }
        listEl.innerHTML = items.map(p => {
          const meta = formatPostMeta(p);
          return `
            <a href="${escapeHtml(p.url)}" class="post-row">
              <span class="ledger-date">${escapeHtml(formatDate(p.date))}</span>
              <span><span class="post-row-title">${escapeHtml(p.title)}</span></span>
              <span class="ledger-meta">${escapeHtml(meta)}</span>
            </a>
          `;
        }).join('');
      };
      searchEl?.addEventListener('input', render);
      render();
      return;
    }

    if (mode === 'writeups') {
      const writeups = allPosts.filter(p => p.category === 'writeups');
      const searchEl = document.getElementById('writeups-search');
      const toggleBtn = document.getElementById('writeups-filters-toggle');
      const drawer = document.getElementById('writeups-filters-drawer');
      const resetBtn = document.getElementById('writeups-reset');
      const platformEl = document.getElementById('writeups-platform');
      const osEl = document.getElementById('writeups-os');
      const diffEl = document.getElementById('writeups-difficulty');
      const tagEl = document.getElementById('writeups-tag');
      const countEl = document.getElementById('writeups-count');
      const listEl = document.getElementById('writeups-list');

      const fill = (sel, vals, label) => {
        if (!sel) return;
        sel.innerHTML = `<option value="all">All ${label}</option>` + [...new Set(vals.filter(Boolean))].sort().map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
      };
      fill(platformEl, writeups.map(p => p.platform), 'Platforms');
      fill(osEl, writeups.map(p => p.os), 'OS');
      fill(diffEl, writeups.map(p => p.difficulty), 'Difficulties');
      fill(tagEl, writeups.flatMap(p => p.tags || []), 'Tags');

      if (urlTag !== 'all' && tagEl) {
        tagEl.value = urlTag;
        if (drawer) drawer.hidden = false;
        toggleBtn?.setAttribute('aria-expanded', 'true');
      }

      toggleBtn?.addEventListener('click', () => {
        if (!drawer) return;
        const next = !drawer.hidden;
        drawer.hidden = next;
        toggleBtn.setAttribute('aria-expanded', String(!next));
      });

      const render = () => {
        const q = (searchEl?.value || '').trim().toLowerCase();
        const pf = platformEl?.value || 'all';
        const os = osEl?.value || 'all';
        const df = diffEl?.value || 'all';
        const tg = tagEl?.value || 'all';
        const items = writeups.filter(p => {
          if (pf !== 'all' && p.platform !== pf) return false;
          if (os !== 'all' && p.os !== os) return false;
          if (df !== 'all' && p.difficulty !== df) return false;
          if (tg !== 'all' && !(p.tags || []).includes(tg)) return false;
          if (q && !`${p.title} ${p.platform || ''} ${p.os || ''} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q)) return false;
          return true;
        });

        if (countEl) countEl.textContent = `Showing ${items.length} of ${writeups.length} writeups`;
        if (!listEl) return;
        if (!items.length) {
          listEl.innerHTML = '<div class="empty-state">No matching writeups.</div>';
          return;
        }
        listEl.innerHTML = items.map(p => {
          const meta = [p.platform, p.os, p.difficulty].filter(Boolean).join(' · ');
          return `
            <a href="${escapeHtml(p.url)}" class="post-row">
              <span class="ledger-date">${escapeHtml(formatDate(p.date))}</span>
              <span><span class="post-row-title">${escapeHtml(p.title)}</span></span>
              <span class="ledger-meta">${escapeHtml(meta)}</span>
            </a>
          `;
        }).join('');
      };

      [searchEl, platformEl, osEl, diffEl, tagEl].forEach(el => {
        el?.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', render);
      });
      resetBtn?.addEventListener('click', () => {
        if (searchEl) searchEl.value = '';
        if (platformEl) platformEl.value = 'all';
        if (osEl) osEl.value = 'all';
        if (diffEl) diffEl.value = 'all';
        if (tagEl) tagEl.value = 'all';
        render();
      });
      render();
      return;
    }

    if (mode === 'exam-reviews') {
      const reviews = allPosts.filter(p => p.category === 'exam-reviews');
      const searchEl = document.getElementById('reviews-search');
      const countEl = document.getElementById('reviews-count');
      const listEl = document.getElementById('reviews-list');

      const render = () => {
        const q = (searchEl?.value || '').trim().toLowerCase();
        const items = reviews.filter(p => !q || `${p.title} ${p.excerpt || ''} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q));
        if (countEl) countEl.textContent = `Showing ${items.length} of ${reviews.length} certification reviews`;
        if (!listEl) return;
        if (!items.length) {
          listEl.innerHTML = '<div class="empty-state">No matching reviews.</div>';
          return;
        }
        listEl.innerHTML = items.map(p => `
          <a href="${escapeHtml(p.url)}" class="post-row">
            <span class="ledger-date">${escapeHtml(formatDate(p.date))}</span>
            <span>
              <div class="post-row-title">${escapeHtml(p.title)}</div>
              <div class="post-row-sub">${escapeHtml(p.excerpt || '')}</div>
            </span>
            <span class="ledger-meta">${escapeHtml(p.reading_time ? `${p.reading_time}m` : '')}</span>
          </a>
        `).join('');
      };
      searchEl?.addEventListener('input', render);
      render();
    }
  }

  function initArticlePage() {
    const prose = document.getElementById('article-prose');
    if (!prose) return;

    prose.querySelectorAll('pre').forEach(pre => {
      if (pre.closest('.code-block-shell')) return;
      const code = pre.querySelector('code');
      const text = (code || pre).textContent || '';
      const lines = text.replace(/\n$/, '').split('\n').length;
      const host = pre.closest('.highlighter-rouge');
      let lang = 'code';
      const cls = `${host?.className || ''} ${code?.className || ''}`;
      const m = cls.match(/language-([a-z0-9_+-]+)/i);
      if (m) lang = m[1].toUpperCase();

      const shell = document.createElement('div');
      shell.className = 'code-block-shell';
      const head = document.createElement('div');
      head.className = 'code-block-head';
      head.innerHTML = `<span>${escapeHtml(lang)} &middot; ${lines} line${lines === 1 ? '' : 's'}</span><button type="button" class="code-copy-btn">Copy</button>`;

      const target = host || pre;
      target.parentNode.insertBefore(shell, target);
      shell.appendChild(head);
      shell.appendChild(pre);
      if (host && host !== pre) host.remove();

      const copyBtn = head.querySelector('.code-copy-btn');
      copyBtn?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = 'Copied';
          setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1500);
        } catch (_) {}
      });

      if (lines > 22) {
        shell.classList.add('is-collapsed');
        const exp = document.createElement('button');
        exp.type = 'button';
        exp.className = 'code-expand-btn';
        exp.textContent = `Expand (${lines} lines)`;
        exp.addEventListener('click', () => {
          const collapsed = shell.classList.toggle('is-collapsed');
          exp.textContent = collapsed ? `Expand (${lines} lines)` : 'Collapse';
        });
        shell.appendChild(exp);
      }
    });

    prose.querySelectorAll('img').forEach(img => {
      img.addEventListener('click', () => {
        openLightbox({ src: img.src, alt: img.alt, title: img.alt || 'Screenshot' });
      });
    });

    const headings = Array.from(prose.querySelectorAll('h2, h3'));
    const desktopToc = document.getElementById('article-toc-nav');
    const mobileToc = document.getElementById('mobile-toc-nav');
    const tocWrap = document.getElementById('toc-sidebar');
    const mobileTocDetails = document.getElementById('mobile-toc-details');

    if (headings.length < 2) {
      if (tocWrap) tocWrap.hidden = true;
      if (mobileTocDetails) mobileTocDetails.hidden = true;
    } else {
      const slugCounts = {};
      const linksHtml = headings.map(h => {
        if (!h.id) {
          let slug = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
          slugCounts[slug] = (slugCounts[slug] || 0) + 1;
          if (slugCounts[slug] > 1) slug += '-' + slugCounts[slug];
          h.id = slug;
        }
        const cls = h.tagName === 'H3' ? 'toc-link toc-link--h3' : 'toc-link';
        return `<a href="#${escapeHtml(h.id)}" class="${cls}" data-toc-id="${escapeHtml(h.id)}">${escapeHtml(h.textContent.trim())}</a>`;
      }).join('');

      if (desktopToc) desktopToc.innerHTML = linksHtml;
      if (mobileToc) {
        mobileToc.innerHTML = linksHtml;
        mobileToc.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
          if (mobileTocDetails) mobileTocDetails.open = false;
        }));
      }

      if ('IntersectionObserver' in window && desktopToc) {
        const tocLinks = Array.from(desktopToc.querySelectorAll('.toc-link'));
        const setActive = (id) => {
          tocLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('data-toc-id') === id));
        };
        const io = new IntersectionObserver((entries) => {
          const hit = entries.find(e => e.isIntersecting);
          if (hit) setActive(hit.target.id);
        }, { rootMargin: '-80px 0px -70% 0px', threshold: 0 });
        headings.forEach(h => io.observe(h));
        if (headings[0]) setActive(headings[0].id);
      }
    }

    const articleEl = document.querySelector('[data-post-url]');
    const relSec = document.getElementById('related-posts-section');
    const relList = document.getElementById('related-posts-list');
    if (articleEl && relSec && relList) {
      const curUrl = articleEl.getAttribute('data-post-url');
      const curCat = articleEl.getAttribute('data-post-category');
      const curTags = (articleEl.getAttribute('data-post-tags') || '').split(',').map(s => s.trim()).filter(Boolean);
      const related = getPostsData()
        .filter(p => p.url !== curUrl)
        .map(p => {
          const overlap = (p.tags || []).filter(t => curTags.includes(t)).length;
          return { p, score: overlap * 3 + (p.category === curCat ? 1 : 0) };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map(x => x.p);

      if (related.length) {
        relSec.hidden = false;
        relList.innerHTML = related.map(p => `
          <a href="${escapeHtml(p.url)}" class="ledger-row">
            <span class="ledger-date">${escapeHtml(formatDate(p.date))}</span>
            <span class="ledger-title">${escapeHtml(p.title)}</span>
            <span class="ledger-meta">${escapeHtml(p.platform || 'Article')}</span>
          </a>
        `).join('');
      }
    }
  }

  function initRoadmapPage() {
    const shell = document.getElementById('roadmap-shell');
    if (!shell) return;

    const STORAGE_KEY = 'cyber_roadmap_done_v1';
    const nodes = Array.from(shell.querySelectorAll('.path-node[data-node-id]'));
    const progressText = document.getElementById('roadmap-progress-text');
    const progressBar = document.getElementById('roadmap-progress-bar');
    const resetBtn = document.getElementById('roadmap-reset-btn');

    let done = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(saved)) done = new Set(saved);
    } catch (_) {}

    const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...done])); } catch (_) {} };

    const updateProgress = () => {
      const total = nodes.length;
      const count = nodes.filter(n => done.has(n.getAttribute('data-node-id'))).length;
      const pct = total ? Math.round((count / total) * 100) : 0;
      if (progressText) progressText.textContent = `${count} / ${total} completed (${pct}%)`;
      if (progressBar) progressBar.style.width = `${pct}%`;

      shell.querySelectorAll('.roadmap-level').forEach(lvl => {
        const lNodes = Array.from(lvl.querySelectorAll('.path-node[data-node-id]'));
        const lDone = lNodes.filter(n => done.has(n.getAttribute('data-node-id'))).length;
        const badge = lvl.querySelector('[data-level-progress]');
        if (badge) badge.textContent = `${lDone}/${lNodes.length} done`;
      });
    };

    nodes.forEach(node => {
      const id = node.getAttribute('data-node-id');
      const cb = node.querySelector('.path-node-checkbox');
      if (!cb) return;
      const checked = done.has(id);
      cb.checked = checked;
      node.classList.toggle('is-completed', checked);
      cb.addEventListener('change', () => {
        if (cb.checked) done.add(id);
        else done.delete(id);
        node.classList.toggle('is-completed', cb.checked);
        save();
        updateProgress();
      });
    });

    resetBtn?.addEventListener('click', () => {
      done.clear();
      save();
      nodes.forEach(n => {
        n.classList.remove('is-completed');
        const cb = n.querySelector('.path-node-checkbox');
        if (cb) cb.checked = false;
      });
      updateProgress();
    });

    updateProgress();
  }

  /* ------------------------------------------------------------------------
     Subtle Hover-Only Magnetic Pull (bounded strictly to direct button hover)
     ------------------------------------------------------------------------ */
  function initSoftMagnet() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    document.querySelectorAll('[data-soft-magnet]').forEach(el => {
      const maxShift = 4;
      const onMove = (e) => {
        if (e.pointerType === 'touch') return;
        const r = el.getBoundingClientRect();
        const nx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2));
        const ny = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2));
        const tx = Math.max(-maxShift, Math.min(maxShift, nx * maxShift));
        const ty = Math.max(-maxShift, Math.min(maxShift, ny * maxShift));
        el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
      };
      const onLeave = () => {
        el.style.transform = '';
      };
      el.addEventListener('pointermove', onMove, { passive: true });
      el.addEventListener('pointerleave', onLeave, { passive: true });
    });
  }

  /* ------------------------------------------------------------------------
     Eager Image Preloader (Editorial Plates + Degree & Course Certificates)
     ------------------------------------------------------------------------ */
  const preloadedImages = [];
  function preloadSiteImages() {
    const isNarrow = window.innerWidth < 960;
    const urls = [
      isNarrow ? '/assets/images/editorial/hero-bg-mobile.webp' : '/assets/images/editorial/hero-bg.webp',
      isNarrow ? '/assets/images/editorial/hero-bg-light-mobile.webp' : '/assets/images/editorial/hero-bg-light.webp',
      '/assets/images/editorial/practice-macro.jpg',
      '/assets/images/editorial/practice-macro-light.jpg',
      '/assets/images/editorial/projects-plate.jpg',
      '/assets/images/editorial/projects-plate-light.jpg',
      '/assets/images/editorial/finale-bg.jpg',
      '/assets/images/editorial/finale-bg-light.jpg',
      '/assets/images/education/Bach-Degree-Certificate-preview.jpg',
      '/assets/images/courses-certificates/TCM-Security_Help-Desk.png',
      '/assets/images/courses-certificates/TCM-Security_PEH.png',
      '/assets/images/courses-certificates/TCM-Security_Programming-100.png',
      '/assets/images/courses-certificates/TCM-Security_SOC-101.png',
      '/assets/images/courses-certificates/TCM-Security_Soft-Skills.png',
      '/assets/images/exam-reviews/hack-the-box-cpts/cpts-certification.png',
      '/assets/images/exam-reviews/tcm-security-psaa/psaa-certification.png'
    ];
    urls.forEach(url => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      preloadedImages.push(img);
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  async function init() {
    initTheme();
    initHeaderScroll();
    initMobileMenu();
    initLightbox();
    initLastUpdated();
    preloadSiteImages();
    await Promise.all([
      initHomePage(),
      initCredentialsPage()
    ]);
    initRadarPage();
    initBlogPages();
    initArticlePage();
    initRoadmapPage();
    initScrollCraft();
    initSightline();
    initSoftMagnet();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
