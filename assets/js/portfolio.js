(function () {
  'use strict';

  const {
    escapeHtml,
    fetchJson,
    getStatValue,
    formatDate,
    getDifficultyClass,
    getDomainClass,
    getPostsData,
    openLightbox
  } = window.SiteCore;

  const state = {
    certs: null,
    courses: null,
    showAllCerts: false,
    certFilter: { q: '', domain: 'all', status: 'all' },
    courseFilter: { q: '', domain: 'all', provider: 'all' },
    courseLimit: 12
  };

  function cleanProviderName(raw) {
    return (raw || '').replace(/^by\s+/i, '').trim();
  }

  function cleanCertStatus(raw) {
    return String(raw || '').replace(/^[\u2705\u231B\s]+/, '').trim();
  }

  function initRoleTyper() {
    const el = document.getElementById('hero-typed-role');
    if (!el) return;
    const roles = [
      'Penetration Tester',
      'AI Red Teamer',
      'Offensive Security Researcher',
      'VAPT Lead @ Tatweer MEA'
    ];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = roles[0];
      return;
    }

    let roleIdx = 0;
    let charIdx = roles[0].length;
    let deleting = true;

    function tick() {
      const word = roles[roleIdx];
      let delay = deleting ? 42 : 78;

      if (deleting) {
        charIdx = Math.max(0, charIdx - 1);
        el.textContent = word.slice(0, charIdx);
        if (charIdx === 0) {
          deleting = false;
          roleIdx = (roleIdx + 1) % roles.length;
          delay = 260;
        }
      } else {
        charIdx = Math.min(word.length, charIdx + 1);
        el.textContent = word.slice(0, charIdx);
        if (charIdx === word.length) {
          deleting = true;
          delay = 1900;
        }
      }

      setTimeout(tick, delay);
    }

    setTimeout(tick, 1800);
  }

  async function initBio() {
    const bioEl = document.getElementById('hero-bio');
    if (!bioEl) return;
    try {
      const data = await fetchJson('/assets/json/about.json');
      if (data && data.text) {
        const parts = data.text.split(/<br\s*\/?>|\n/i).map(s => s.trim()).filter(Boolean);
        bioEl.innerHTML = parts.map(p => `<p>${escapeHtml(p)}</p>`).join('');
      }
    } catch (_) {}
  }

  async function initProofTelemetry() {
    const strip = document.getElementById('proof-strip');
    const drawer = document.getElementById('full-telemetry-grid');
    const summaryLabel = document.getElementById('telemetry-summary-label');
    const teaser = document.getElementById('telemetry-teaser');
    const articlesLink = document.getElementById('writing-all-articles-link');
    if (!strip && !drawer && !summaryLabel && !teaser && !articlesLink) return;

    try {
      const stats = await fetchJson('/assets/json/statistics.json');
      if (!Array.isArray(stats)) return;

      const headlineLabels = [
        'Rooted Hack The Box Labs',
        'Solved TryHackMe Rooms',
        'Earned Practical Certifications',
        'Published Blog Articles'
      ];

      if (strip) {
        const picked = headlineLabels
          .map(lbl => stats.find(s => s.label === lbl))
          .filter(Boolean);
        const items = picked.length === 4 ? picked : stats.slice(0, 4);

        const shortLabels = {
          'Rooted Hack The Box Labs': 'HTB Labs Rooted',
          'Solved TryHackMe Rooms': 'THM Rooms Solved',
          'Earned Practical Certifications': 'Practical Certs',
          'Published Blog Articles': 'Published Articles'
        };

        strip.innerHTML = items.map(s => `
          <div class="proof-item">
            <span class="proof-val">${escapeHtml(s.value)}</span>
            <span class="proof-label">${escapeHtml(shortLabels[s.label] || s.label)}</span>
          </div>
        `).join('');
      }

      if (drawer) {
        drawer.innerHTML = stats.map(s => `
          <div class="telemetry-row">
            <span class="muted">${escapeHtml(s.label)}</span>
            <strong class="mono">${escapeHtml(s.value)}</strong>
          </div>
        `).join('');
      }

      if (summaryLabel && stats.length > 0) {
        summaryLabel.textContent = `All operational telemetry (${stats.length} metric${stats.length === 1 ? '' : 's'})`;
      }

      if (teaser) {
        const teaserKey = teaser.dataset.statLabel || 'Completed Online Courses';
        const coursesCount = getStatValue(stats, teaserKey);
        if (coursesCount !== null) {
          teaser.textContent = `${coursesCount} Completed online course${Number(coursesCount) === 1 ? '' : 's'} and more`;
        }
      }

      if (articlesLink) {
        const articlesKey = articlesLink.dataset.statLabel || 'Published Blog Articles';
        const articlesCount = getStatValue(stats, articlesKey);
        if (articlesCount !== null) {
          articlesLink.textContent = `View all ${articlesCount} article${Number(articlesCount) === 1 ? '' : 's'} →`;
        }
      }
    } catch (_) {}
  }

  async function initHomePublications() {
    const list = document.getElementById('home-publications-list');
    if (!list) return;
    const posts = await getPostsData();
    const top = posts.slice(0, 3);
    if (!top.length) {
      list.innerHTML = '<div class="quiet" style="padding:1rem 0;">No publications yet.</div>';
      return;
    }

    list.innerHTML = top.map(post => {
      const catLabel = post.category === 'lab-notes'
        ? 'Lab Note'
        : (post.category === 'exam-reviews' ? 'Cert Review' : 'Writeup');
      const url = post.url || `/blog/${post.category}/${post.slug}/`;
      return `
        <a href="${escapeHtml(url)}" class="ledger-row">
          <span class="ledger-date">${escapeHtml(formatDate(post.date))}</span>
          <span class="ledger-main">
            <span class="ledger-title">${escapeHtml(post.title)}</span>
          </span>
          <span class="ledger-meta">
            <span class="chip">${escapeHtml(catLabel)}</span>
            <span class="mono quiet" aria-hidden="true">→</span>
          </span>
        </a>
      `;
    }).join('');
  }

  async function initProjects() {
    const container = document.getElementById('projects-ledger');
    if (!container) return;
    try {
      const projects = await fetchJson('/assets/json/projects.json');
      container.innerHTML = projects.map((proj, idx) => {
        const primarySkill = (proj.skills && proj.skills[0]) ? proj.skills[0] : 'Engineering';
        const linksHtml = Array.isArray(proj.links) && proj.links.length
          ? proj.links.map(l => `
              <a href="${escapeHtml(l.link)}" target="_blank" rel="noopener noreferrer" class="editorial-link">
                ${escapeHtml(l.title)} ↗
              </a>
            `).join('')
          : '<span class="mono quiet" style="font-size:0.75rem;">Responsible disclosure — privately coordinated</span>';

        return `
          <details class="project-ledger-item">
            <summary class="project-ledger-summary">
              <span class="project-num">0${idx + 1}</span>
              <span class="project-name">${escapeHtml(proj.title)}</span>
              <span class="chip">${escapeHtml(primarySkill)}</span>
              <span class="project-toggle-icon" aria-hidden="true">+</span>
            </summary>
            <div class="project-ledger-body">
              <p class="project-desc">${escapeHtml(proj.description)}</p>
              <div class="project-tags">
                ${(proj.skills || []).map(sk => `<span class="chip">${escapeHtml(sk)}</span>`).join('')}
              </div>
              <div class="project-links">${linksHtml}</div>
            </div>
          </details>
        `;
      }).join('');
    } catch (_) {}
  }

  async function initEducation() {
    const container = document.getElementById('education-container');
    if (!container) return;
    try {
      const data = await fetchJson('/assets/json/education.json');
      const deg = data.degree;
      if (!deg) return;

      container.innerHTML = `
        <article class="specimen-frame academic-entry">
          <div class="academic-inst">${escapeHtml(deg.institution)}</div>
          <div class="academic-deg">${escapeHtml(deg.program)}</div>
          <div class="academic-meta">
            <span class="chip">${escapeHtml(deg.period)}</span>
            <span class="chip chip-verified">GPA ${escapeHtml(deg.grade)}</span>
            <span class="chip">${escapeHtml(deg.honors)}</span>
          </div>
          <div style="margin-top:0.85rem; display:flex; flex-wrap:wrap; gap:0.85rem; align-items:center;">
            <button type="button" class="btn btn-secondary btn-sm" id="edu-open-lightbox-btn">
              <i class="fas fa-eye" aria-hidden="true"></i> Inspect Degree Certificate
            </button>
            <a href="${escapeHtml(deg.certificate.image)}" target="_blank" rel="noopener noreferrer" class="editorial-link">
              Full Image ↗
            </a>
          </div>
        </article>
      `;

      const openCert = () => openLightbox({
        src: deg.certificate.image,
        alt: deg.certificate.title,
        title: deg.program,
        subtitle: `${deg.institution} · ${deg.period}`,
        caption: deg.certificate.description,
        badge: `Verified Degree · GPA ${deg.grade}`
      });

      document.getElementById('edu-open-lightbox-btn')?.addEventListener('click', openCert);
    } catch (_) {}
  }

  async function initHighlights() {
    const list = document.getElementById('highlights-list');
    if (!list) return;
    try {
      const items = await fetchJson('/assets/json/highlights.json');
      list.innerHTML = items.map((item, idx) => `
        <details class="project-ledger-item">
          <summary class="project-ledger-summary">
            <span class="project-num">0${idx + 1}</span>
            <span class="project-name">${escapeHtml(item.title)}</span>
            <span class="chip"><i class="${escapeHtml(item.icon)}" aria-hidden="true"></i></span>
            <span class="project-toggle-icon" aria-hidden="true">+</span>
          </summary>
          <div class="project-ledger-body">
            <p class="project-desc">${escapeHtml(item.description)}</p>
          </div>
        </details>
      `).join('');
    } catch (_) {}
  }

  function renderCredentialsSummary() {
    const summaryEl = document.getElementById('cred-summary');
    const certCount = document.getElementById('tab-certs-count');
    const courseCount = document.getElementById('tab-courses-count');
    const courseSearch = document.getElementById('course-search-input');

    if (Array.isArray(state.certs)) {
      if (summaryEl) {
        const earned = state.certs.filter(c => c.finished === true || c.finished === 'true').length;
        const pending = state.certs.filter(c => c.finished === 'partial').length;
        summaryEl.innerHTML = `
          <span class="chip chip-verified">${earned} Verified</span>
          <span class="chip chip-amber">${pending} Exam-Pending</span>
        `;
      }
      if (certCount) {
        certCount.textContent = state.certs.length;
        certCount.hidden = false;
      }
    }

    if (Array.isArray(state.courses)) {
      if (courseCount) {
        courseCount.textContent = state.courses.length;
        courseCount.hidden = false;
      }
      if (courseSearch && state.courses.length > 0) {
        courseSearch.placeholder = `Search ${state.courses.length} course${state.courses.length === 1 ? '' : 's'} (e.g., Splunk, Active Directory, LLM)...`;
      }
    }
  }

  function populateCredentialSelects() {
    if (state.certs) {
      const domainSel = document.getElementById('cert-domain-select');
      if (domainSel && domainSel.options.length <= 1) {
        [...new Set(state.certs.map(c => c.type).filter(Boolean))].sort().forEach(t => domainSel.add(new Option(t, t)));
      }
    }
    if (state.courses) {
      const domainSel = document.getElementById('course-domain-select');
      const provSel = document.getElementById('course-provider-select');
      if (domainSel && domainSel.options.length <= 1) {
        [...new Set(state.courses.map(c => c.type).filter(Boolean))].sort().forEach(t => domainSel.add(new Option(t, t)));
      }
      if (provSel && provSel.options.length <= 1) {
        [...new Set(state.courses.map(c => cleanProviderName(c.provider)).filter(Boolean))].sort().forEach(p => provSel.add(new Option(p, p)));
      }
    }
  }

  function renderCertifications() {
    const list = document.getElementById('certifications-list');
    const footerEl = document.getElementById('certifications-footer');
    if (!list || !state.certs) return;

    const { q, domain, status } = state.certFilter;
    const query = q.trim().toLowerCase();
    const isFiltering = Boolean(query || domain !== 'all' || status !== 'all');

    const filtered = state.certs.filter(cert => {
      const isPending = cert.finished === 'partial';
      const isEarned = cert.finished === true || cert.finished === 'true';
      if (status === 'verified' && !isEarned) return false;
      if (status === 'pending' && !isPending) return false;
      if (domain !== 'all' && cert.type !== domain) return false;
      if (query) {
        const hay = `${cert.title} ${cert.provider} ${cert.type} ${cert.status}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const visible = (state.showAllCerts || isFiltering) ? filtered : filtered.slice(0, 6);

    if (!filtered.length) {
      list.innerHTML = `<div class="quiet" style="padding:1.5rem 0;">No certifications match your filter.</div>`;
      if (footerEl) {
        footerEl.innerHTML = `<span class="mono quiet" style="font-size:0.74rem;">0 of ${state.certs.length} certifications</span>`;
      }
      return;
    }

    list.innerHTML = visible.map((cert, idx) => {
      const isPending = cert.finished === 'partial';
      const statusChip = isPending
        ? '<span class="chip chip-amber">Exam Pending</span>'
        : '<span class="chip chip-verified">Verified</span>';
      const cleanStatus = cleanCertStatus(cert.status);
      const proofLabel = isPending ? 'Path ↗' : 'Verify ↗';

      return `
        <div class="cert-row">
          <span class="mono quiet" style="font-size:0.74rem;">${String(idx + 1).padStart(2, '0')}</span>
          <div class="ledger-main">
            <span class="ledger-title" style="font-size:1.05rem;">${escapeHtml(cert.title)}</span>
            <span class="ledger-sub" style="font-size:0.82rem;">
              <span class="mono quiet">${escapeHtml(cleanProviderName(cert.provider))}</span> · ${escapeHtml(cleanStatus)}
            </span>
          </div>
          <div class="cert-row-actions">
            <span class="chip ${getDomainClass(cert.type)}">${escapeHtml(cert.type || 'Security')}</span>
            ${statusChip}
            ${cert.detailsLink ? `<a href="${escapeHtml(cert.detailsLink)}" target="_blank" rel="noopener noreferrer" class="editorial-link">Details</a>` : ''}
            ${cert.proofLink && cert.proofLink !== '#' ? `<a href="${escapeHtml(cert.proofLink)}" target="_blank" rel="noopener noreferrer" class="editorial-link">${proofLabel}</a>` : ''}
          </div>
        </div>
      `;
    }).join('');

    if (footerEl) {
      const remaining = filtered.length - visible.length;
      const countText = `<span class="mono quiet" style="font-size:0.74rem;">Showing ${visible.length} of ${filtered.length} certifications</span>`;
      if (!isFiltering && filtered.length > 6) {
        footerEl.innerHTML = `
          ${countText}
          <button type="button" class="btn btn-secondary btn-sm" id="toggle-all-certs-btn">
            ${state.showAllCerts ? 'Show less ↑' : `Show all (${filtered.length})`}
          </button>
        `;
        document.getElementById('toggle-all-certs-btn')?.addEventListener('click', () => {
          state.showAllCerts = !state.showAllCerts;
          renderCertifications();
        });
      } else {
        footerEl.innerHTML = countText;
      }
    }
  }

  function renderCourses() {
    const container = document.getElementById('courses-container');
    const statusLine = document.getElementById('course-filter-status');
    const pagBar = document.getElementById('courses-pagination');
    if (!container || !state.courses) return;

    const { q, domain, provider } = state.courseFilter;
    const query = q.trim().toLowerCase();

    const filtered = state.courses.filter(c => {
      if (domain !== 'all' && c.type !== domain) return false;
      if (provider !== 'all' && cleanProviderName(c.provider) !== provider) return false;
      if (query) {
        const hay = `${c.title} ${c.provider} ${c.type}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const visible = filtered.slice(0, state.courseLimit);

    if (statusLine) {
      statusLine.textContent = `Showing ${visible.length} of ${filtered.length} matching courses (${state.courses.length} total)`;
    }

    if (!filtered.length) {
      container.innerHTML = `<div class="quiet" style="padding:1.5rem 0;">No courses match "${escapeHtml(q)}".</div>`;
      if (pagBar) pagBar.innerHTML = '';
      return;
    }

    container.innerHTML = `
      <div class="course-table-wrap">
        <table class="course-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Course</th>
              <th>Domain</th>
              <th>Provider</th>
              <th>Verify</th>
            </tr>
          </thead>
          <tbody>
            ${visible.map((c, idx) => `
              <tr>
                <td class="mono quiet">${idx + 1}</td>
                <td><strong>${escapeHtml(c.title)}</strong></td>
                <td><span class="chip ${getDomainClass(c.type)}">${escapeHtml(c.type || 'General')}</span></td>
                <td class="mono quiet" style="font-size:0.76rem;">${escapeHtml(cleanProviderName(c.provider))}</td>
                <td style="white-space:nowrap;">
                  ${c.detailsLink ? `<a href="${escapeHtml(c.detailsLink)}" target="_blank" rel="noopener noreferrer" class="editorial-link" style="margin-right:0.55rem;">Syllabus</a>` : ''}
                  ${c.certificateLink ? `<a href="${escapeHtml(c.certificateLink)}" target="_blank" rel="noopener noreferrer" class="editorial-link">Proof ↗</a>` : ''}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    if (pagBar) {
      const canShowLess = state.courseLimit > 12 && visible.length > 12;
      const showLessBtn = canShowLess
        ? `<button type="button" class="btn btn-ghost btn-sm" id="courses-show-less-btn">Show less ↑</button>`
        : '';

      if (visible.length < filtered.length) {
        const remaining = filtered.length - visible.length;
        pagBar.innerHTML = `
          <span class="mono quiet" style="font-size:0.74rem;">${remaining} more courses in log</span>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="courses-load-more-btn">Load more</button>
            <button type="button" class="btn btn-ghost btn-sm" id="courses-show-all-btn">Show all (${filtered.length})</button>
            ${showLessBtn}
          </div>
        `;
        document.getElementById('courses-load-more-btn')?.addEventListener('click', () => {
          state.courseLimit += 24;
          renderCourses();
        });
        document.getElementById('courses-show-all-btn')?.addEventListener('click', () => {
          state.courseLimit = filtered.length;
          renderCourses();
        });
      } else if (canShowLess) {
        pagBar.innerHTML = `
          <span class="mono quiet" style="font-size:0.74rem;">All ${filtered.length} matching courses shown</span>
          ${showLessBtn}
        `;
      } else {
        pagBar.innerHTML = '';
      }

      document.getElementById('courses-show-less-btn')?.addEventListener('click', () => {
        state.courseLimit = 12;
        renderCourses();
      });
    }
  }

  async function initCredentials() {
    const tabCerts = document.getElementById('tab-btn-certs');
    const tabCourses = document.getElementById('tab-btn-courses');
    const panelCerts = document.getElementById('panel-certifications');
    const panelCourses = document.getElementById('panel-courses');
    const certFiltersToggle = document.getElementById('cert-filters-toggle');
    const certFilterStrip = document.getElementById('cert-filter-strip');
    if (!tabCerts || !tabCourses) return;

    function switchTab(tab) {
      const isCert = tab === 'certifications';
      tabCerts.classList.toggle('is-active', isCert);
      tabCourses.classList.toggle('is-active', !isCert);
      tabCerts.setAttribute('aria-selected', String(isCert));
      tabCourses.setAttribute('aria-selected', String(!isCert));
      if (panelCerts) panelCerts.hidden = !isCert;
      if (panelCourses) panelCourses.hidden = isCert;
      if (certFiltersToggle) certFiltersToggle.hidden = !isCert;
    }

    if (certFiltersToggle && certFilterStrip) {
      certFiltersToggle.addEventListener('click', () => {
        const nextOpen = certFilterStrip.hidden;
        certFilterStrip.hidden = !nextOpen;
        certFiltersToggle.setAttribute('aria-expanded', String(nextOpen));
      });
    }

    tabCerts.addEventListener('click', () => switchTab('certifications'));
    tabCourses.addEventListener('click', () => switchTab('courses'));

    const certSearch = document.getElementById('cert-search-input');
    const certDomain = document.getElementById('cert-domain-select');
    const certStatus = document.getElementById('cert-status-select');
    const certReset = document.getElementById('cert-reset-btn');

    certSearch?.addEventListener('input', (e) => { state.certFilter.q = e.target.value; renderCertifications(); });
    certDomain?.addEventListener('change', (e) => { state.certFilter.domain = e.target.value; renderCertifications(); });
    certStatus?.addEventListener('change', (e) => { state.certFilter.status = e.target.value; renderCertifications(); });
    certReset?.addEventListener('click', () => {
      state.certFilter = { q: '', domain: 'all', status: 'all' };
      if (certSearch) certSearch.value = '';
      if (certDomain) certDomain.value = 'all';
      if (certStatus) certStatus.value = 'all';
      renderCertifications();
    });

    const courseSearch = document.getElementById('course-search-input');
    const courseDomain = document.getElementById('course-domain-select');
    const courseProvider = document.getElementById('course-provider-select');
    const courseReset = document.getElementById('course-reset-btn');

    courseSearch?.addEventListener('input', (e) => { state.courseFilter.q = e.target.value; state.courseLimit = 12; renderCourses(); });
    courseDomain?.addEventListener('change', (e) => { state.courseFilter.domain = e.target.value; state.courseLimit = 12; renderCourses(); });
    courseProvider?.addEventListener('change', (e) => { state.courseFilter.provider = e.target.value; state.courseLimit = 12; renderCourses(); });
    courseReset?.addEventListener('click', () => {
      state.courseFilter = { q: '', domain: 'all', provider: 'all' };
      state.courseLimit = 12;
      if (courseSearch) courseSearch.value = '';
      if (courseDomain) courseDomain.value = 'all';
      if (courseProvider) courseProvider.value = 'all';
      renderCourses();
    });

    const [certs, courses] = await Promise.all([
      fetchJson('/assets/json/certifications.json').catch(() => null),
      fetchJson('/assets/json/courses.json').catch(() => null)
    ]);

    state.certs = certs;
    state.courses = courses;
    renderCredentialsSummary();
    populateCredentialSelects();
    renderCertifications();
    renderCourses();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initRoleTyper();
    initBio();
    initProofTelemetry();
    initHomePublications();
    initProjects();
    initEducation();
    initHighlights();
    initCredentials();
  });
})();
