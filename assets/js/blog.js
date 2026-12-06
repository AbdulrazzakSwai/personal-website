(function () {
  'use strict';

  const {
    escapeHtml,
    formatDate,
    getOsIconClass,
    getDifficultyClass,
    getPostsData,
    openLightbox
  } = window.SiteCore;

  function renderMetaChips(post, opts = {}) {
    const osIcon = getOsIconClass(post.os);
    const diffCls = getDifficultyClass(post.difficulty);
    const catLabel = post.category === 'lab-notes'
      ? 'Lab Notes'
      : (post.category === 'exam-reviews' ? 'Cert Review' : 'Writeup');

    return [
      opts.showCategory ? `<span class="chip chip-accent">${escapeHtml(catLabel)}</span>` : '',
      !opts.hideDate ? `<span class="chip">${escapeHtml(formatDate(post.date))}</span>` : '',
      post.reading_time ? `<span class="chip">${post.reading_time}m</span>` : '',
      post.platform ? `<span class="chip">${escapeHtml(post.platform)}</span>` : '',
      post.type && !opts.compact ? `<span class="chip">${escapeHtml(post.type)}</span>` : '',
      post.note_type ? `<span class="chip">${escapeHtml(post.note_type)}</span>` : '',
      post.os ? `<span class="chip"><i class="${osIcon}" aria-hidden="true"></i> ${escapeHtml(post.os)}</span>` : '',
      post.difficulty ? `<span class="chip ${diffCls}">${escapeHtml(post.difficulty)}</span>` : ''
    ].filter(Boolean).join('');
  }

  function renderTagLinks(tags, category, limit = 4) {
    const list = Array.isArray(tags) ? tags.slice(0, limit) : [];
    const base = category ? `/blog/${category}/` : '/blog/writeups/';
    return list.map(t => `<a href="${base}?tag=${encodeURIComponent(t)}" class="tag-chip">#${escapeHtml(t)}</a>`).join('');
  }

  function spotlightLabel(category) {
    if (category === 'writeups') return 'Writeup';
    if (category === 'exam-reviews') return 'Certification Review';
    if (category === 'lab-notes') return 'Lab Note';
    return 'Publication';
  }

  function renderSpotlight(posts, category) {
    const el = document.getElementById('blog-spotlight');
    if (!el) return;
    const kicker = `// Latest ${spotlightLabel(category)}`;
    const pool = category ? posts.filter(p => p.category === category) : posts;
    const latest = pool[0];
    if (!latest) {
      const emptyTitle = category === 'lab-notes' ? 'No lab notes yet' : 'No publications yet';
      const emptyDesc = category === 'lab-notes'
        ? 'Dated experiments will appear here.'
        : 'New technical dispatches will appear here when published.';
      el.innerHTML = `
        <div class="specimen-frame spotlight-card">
          <div class="chapter-kicker" style="margin-bottom:0;">${escapeHtml(kicker)}</div>
          <h2 class="spotlight-title">${emptyTitle}</h2>
          <p class="spotlight-excerpt">${emptyDesc}</p>
        </div>
      `;
      return;
    }

    const url = latest.url || `/blog/${latest.category}/${latest.slug}/`;
    el.innerHTML = `
      <article class="specimen-frame spotlight-card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
          <span class="chapter-kicker" style="margin-bottom:0;">${escapeHtml(kicker)}</span>
          <span class="mono quiet" style="font-size:0.72rem;">${escapeHtml(formatDate(latest.date))}</span>
        </div>
        <div class="post-meta-row">${renderMetaChips(latest, { showCategory: !category, hideDate: true, compact: true })}</div>
        <h2 class="spotlight-title"><a href="${escapeHtml(url)}">${escapeHtml(latest.title)}</a></h2>
        <p class="spotlight-excerpt">${escapeHtml(latest.excerpt)}</p>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding-top:0.6rem; border-top:1px solid var(--rule);">
          <div class="post-tags-row">${renderTagLinks(latest.tags, latest.category, 3)}</div>
          <a href="${escapeHtml(url)}" class="editorial-link">Read ↗</a>
        </div>
      </article>
    `;
  }

  function renderDispatchRow(post, opts = {}) {
    const url = post.url || `/blog/${post.category}/${post.slug}/`;
    const showExcerpt = Boolean(opts.showExcerpt);
    const showTags = Boolean(opts.showTags);
    return `
      <article class="dispatch-row">
        <span class="dispatch-date">${escapeHtml(formatDate(post.date))}</span>
        <div class="dispatch-main">
          <h3 class="dispatch-title"><a href="${escapeHtml(url)}">${escapeHtml(post.title)}</a></h3>
          ${showExcerpt ? `<p class="dispatch-excerpt">${escapeHtml(post.excerpt)}</p>` : ''}
          ${showTags ? `<div class="post-tags-row">${renderTagLinks(post.tags, post.category, 4)}</div>` : ''}
        </div>
        <div class="dispatch-chips">
          ${renderMetaChips(post, { showCategory: opts.showCategory, hideDate: true, compact: true })}
        </div>
      </article>
    `;
  }

  function renderPostCard(post, opts = {}) {
    const url = post.url || `/blog/${post.category}/${post.slug}/`;
    const btnText = opts.readLabel || 'Read article';
    return `
      <article class="post-card">
        <div class="post-meta-row">${renderMetaChips(post, { showCategory: opts.showCategory })}</div>
        <h3 class="post-card-title"><a href="${escapeHtml(url)}">${escapeHtml(post.title)}</a></h3>
        <p class="post-card-excerpt">${escapeHtml(post.excerpt)}</p>
        ${(post.tags && post.tags.length) ? `<div class="post-tags-row">${renderTagLinks(post.tags, post.category, 4)}</div>` : ''}
        <div style="display:flex; justify-content:space-between; align-items:center; padding-top:0.6rem; border-top:1px solid var(--rule); margin-top:auto;">
          <span class="mono quiet" style="font-size:0.72rem;">/${escapeHtml(post.category)}</span>
          <a href="${escapeHtml(url)}" class="editorial-link">${escapeHtml(btnText)} →</a>
        </div>
      </article>
    `;
  }

  function renderBlogLanding(posts) {
    renderSpotlight(posts, null);

    const catGrid = document.getElementById('category-cards');
    if (catGrid) {
      const categories = [
        {
          title: 'Writeups',
          desc: 'Step-by-step HTB machine walkthroughs and CyberDefenders incident investigations.',
          url: '/blog/writeups/',
          badge: `${posts.filter(p => p.category === 'writeups').length} posts`
        },
        {
          title: 'Lab Notes',
          desc: 'Short, dated notes on AI agents, browser automation, Linux, and security labs.',
          url: '/blog/lab-notes/',
          badge: `${posts.filter(p => p.category === 'lab-notes').length} notes`
        },
        {
          title: 'Certification Reviews',
          desc: 'First-hand practical exam blueprints, prep strategies, and tooling breakdowns.',
          url: '/blog/exam-reviews/',
          badge: `${posts.filter(p => p.category === 'exam-reviews').length} posts`
        },
        {
          title: 'Cybersecurity Path',
          desc: 'Interactive 7-level practical roadmap taking learners from IT basics to specialist.',
          url: '/blog/ultimate-cybersecurity-path/',
          badge: 'Syllabus'
        }
      ];

      catGrid.innerHTML = categories.map(c => `
        <article class="blog-section-card">
          <span class="mono quiet" style="font-size:0.7rem;">${escapeHtml(c.badge)}</span>
          <h3>${escapeHtml(c.title)}</h3>
          <p>${escapeHtml(c.desc)}</p>
          <a href="${c.url}" class="editorial-link" style="align-self:flex-start;">Open section →</a>
        </article>
      `).join('');
    }

    const recentList = document.getElementById('recent-posts');
    const searchInput = document.getElementById('blog-landing-search');
    const countLabel = document.getElementById('blog-landing-count');
    const pillsWrap = document.getElementById('blog-category-pills');
    const pagWrap = document.getElementById('blog-landing-pagination');
    if (!recentList) return;

    let activeCat = 'all';
    let limit = 10;

    function drawRecent() {
      const q = (searchInput?.value || '').trim().toLowerCase();
      const byCat = activeCat === 'all' ? posts : posts.filter(p => p.category === activeCat);
      const matched = q
        ? byCat.filter(p => `${p.title} ${p.excerpt} ${p.platform || ''} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q))
        : byCat;

      const visible = q ? matched : matched.slice(0, limit);

      if (countLabel) {
        countLabel.textContent = q
          ? `Found ${matched.length} matching article${matched.length === 1 ? '' : 's'}`
          : `Showing ${visible.length} of ${matched.length} publications`;
      }

      if (!matched.length) {
        recentList.innerHTML = `<div class="empty-box">No publications match "${escapeHtml(searchInput?.value || '')}".</div>`;
        if (pagWrap) pagWrap.innerHTML = '';
        return;
      }

      recentList.innerHTML = `<div class="dispatch-ledger">${visible.map(p => renderDispatchRow(p, { showCategory: true })).join('')}</div>`;

      if (pagWrap) {
        const canShowLess = !q && limit > 10 && visible.length > 10;
        const showLessBtn = canShowLess
          ? `<button type="button" class="btn btn-ghost btn-sm" id="blog-show-less-btn">Show less ↑</button>`
          : '';

        if (!q && visible.length < matched.length) {
          const remaining = matched.length - visible.length;
          pagWrap.innerHTML = `
            <span class="mono quiet" style="font-size:0.74rem;">${remaining} older publication${remaining === 1 ? '' : 's'} available</span>
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" id="blog-load-more-btn">Load more</button>
              <button type="button" class="btn btn-ghost btn-sm" id="blog-show-all-btn" style="border:1px solid var(--rule);">Show all (${matched.length})</button>
              ${showLessBtn}
            </div>
          `;
          document.getElementById('blog-load-more-btn')?.addEventListener('click', () => {
            limit += 10;
            drawRecent();
          });
          document.getElementById('blog-show-all-btn')?.addEventListener('click', () => {
            limit = matched.length;
            drawRecent();
          });
        } else if (canShowLess) {
          pagWrap.innerHTML = `
            <span class="mono quiet" style="font-size:0.74rem;">All ${matched.length} publications shown</span>
            ${showLessBtn}
          `;
        } else {
          pagWrap.innerHTML = '';
        }

        document.getElementById('blog-show-less-btn')?.addEventListener('click', () => {
          limit = 10;
          drawRecent();
        });
      }
    }

    pillsWrap?.querySelectorAll('[data-blog-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeCat = btn.getAttribute('data-blog-cat') || 'all';
        limit = 10;
        pillsWrap.querySelectorAll('[data-blog-cat]').forEach(b => b.classList.toggle('is-active', b === btn));
        drawRecent();
      });
    });

    searchInput?.addEventListener('input', () => {
      limit = 10;
      drawRecent();
    });
    drawRecent();
  }

  function renderWriteupsExplorer(allPosts) {
    const writeups = allPosts.filter(p => p.category === 'writeups');
    renderSpotlight(allPosts, 'writeups');

    const content = document.getElementById('writeups-content');
    const countEl = document.getElementById('writeups-count');
    const searchEl = document.getElementById('writeups-search');
    const platEl = document.getElementById('writeups-platform');
    const typeEl = document.getElementById('writeups-type');
    const osEl = document.getElementById('writeups-os');
    const diffEl = document.getElementById('writeups-difficulty');
    const tagEl = document.getElementById('writeups-tag');
    const resetEl = document.getElementById('writeups-reset');
    const filtersToggle = document.getElementById('writeups-filters-toggle');
    const filtersDrawer = document.getElementById('writeups-filters-drawer');
    const viewLedgerBtn = document.getElementById('writeups-view-ledger');
    const viewCardsBtn = document.getElementById('writeups-view-cards');
    if (!content) return;

    const params = new URLSearchParams(window.location.search);
    const state = {
      q: params.get('q') || '',
      platform: params.get('platform') || 'all',
      type: params.get('type') || 'all',
      os: params.get('os') || 'all',
      diff: params.get('diff') || 'all',
      tag: params.get('tag') || 'all',
      view: params.get('view') === 'cards' ? 'cards' : 'ledger'
    };

    function countActiveFilters() {
      return [state.platform, state.type, state.os, state.diff, state.tag].filter(v => v !== 'all').length;
    }

    function syncFilterButton() {
      if (!filtersToggle) return;
      const n = countActiveFilters();
      filtersToggle.innerHTML = `<i class="fas fa-sliders-h" aria-hidden="true"></i> Filters${n ? ` (${n})` : ''}`;
    }

    if (filtersDrawer && filtersToggle) {
      const startOpen = countActiveFilters() > 0;
      filtersDrawer.hidden = !startOpen;
      filtersToggle.setAttribute('aria-expanded', String(startOpen));
      filtersToggle.addEventListener('click', () => {
        const nextOpen = filtersDrawer.hidden;
        filtersDrawer.hidden = !nextOpen;
        filtersToggle.setAttribute('aria-expanded', String(nextOpen));
      });
    }

    const platforms = [...new Set(writeups.map(p => p.platform).filter(Boolean))].sort();
    const types = [...new Set(writeups.map(p => p.type).filter(Boolean))].sort();
    const oses = [...new Set(writeups.map(p => p.os).filter(Boolean))].sort();
    const diffs = [...new Set(writeups.map(p => p.difficulty).filter(Boolean))];
    const diffOrder = ['Very Easy', 'Easy', 'Medium', 'Hard', 'Insane'];
    diffs.sort((a, b) => (diffOrder.indexOf(a) === -1 ? 99 : diffOrder.indexOf(a)) - (diffOrder.indexOf(b) === -1 ? 99 : diffOrder.indexOf(b)));

    const tags = new Set();
    writeups.forEach(p => (p.tags || []).forEach(t => { if (t) tags.add(t); }));
    const sortedTags = [...tags].sort((a, b) => a.localeCompare(b));

    platforms.forEach(v => platEl?.add(new Option(v, v)));
    types.forEach(v => typeEl?.add(new Option(v, v)));
    oses.forEach(v => osEl?.add(new Option(v, v)));
    diffs.forEach(v => diffEl?.add(new Option(v, v)));
    sortedTags.forEach(t => tagEl?.add(new Option(`#${t}`, t)));

    if (searchEl) searchEl.value = state.q;
    if (platEl && [...platEl.options].some(o => o.value === state.platform)) platEl.value = state.platform;
    if (typeEl && [...typeEl.options].some(o => o.value === state.type)) typeEl.value = state.type;
    if (osEl && [...osEl.options].some(o => o.value === state.os)) osEl.value = state.os;
    if (diffEl && [...diffEl.options].some(o => o.value === state.diff)) diffEl.value = state.diff;
    if (tagEl && [...tagEl.options].some(o => o.value === state.tag)) tagEl.value = state.tag;

    function syncUrl() {
      const next = new URLSearchParams();
      if (state.q) next.set('q', state.q);
      if (state.platform !== 'all') next.set('platform', state.platform);
      if (state.type !== 'all') next.set('type', state.type);
      if (state.os !== 'all') next.set('os', state.os);
      if (state.diff !== 'all') next.set('diff', state.diff);
      if (state.tag !== 'all') next.set('tag', state.tag);
      if (state.view !== 'ledger') next.set('view', state.view);
      const qs = next.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''));
    }

    function syncViewButtons() {
      viewLedgerBtn?.classList.toggle('is-active', state.view === 'ledger');
      viewCardsBtn?.classList.toggle('is-active', state.view === 'cards');
    }

    function draw() {
      syncUrl();
      syncViewButtons();
      syncFilterButton();

      const query = state.q.trim().toLowerCase();
      const filtered = writeups.filter(p => {
        if (state.platform !== 'all' && p.platform !== state.platform) return false;
        if (state.type !== 'all' && p.type !== state.type) return false;
        if (state.os !== 'all' && p.os !== state.os) return false;
        if (state.diff !== 'all' && p.difficulty !== state.diff) return false;
        if (state.tag !== 'all' && !(p.tags || []).includes(state.tag)) return false;
        if (query) {
          const hay = `${p.title} ${p.excerpt} ${p.platform || ''} ${p.os || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      });

      if (countEl) {
        countEl.textContent = `Showing ${filtered.length} of ${writeups.length} writeups`;
      }

      if (!filtered.length) {
        content.innerHTML = `
          <div class="empty-box">
            <p style="margin-bottom:0.85rem;">No writeups match your selected filters.</p>
            <button type="button" class="btn btn-primary btn-sm" id="writeups-empty-reset">Reset All Filters</button>
          </div>
        `;
        document.getElementById('writeups-empty-reset')?.addEventListener('click', resetAll);
        return;
      }

      if (state.view === 'cards') {
        content.innerHTML = `<div class="posts-grid">${filtered.map(p => renderPostCard(p, { readLabel: 'Read writeup' })).join('')}</div>`;
      } else {
        content.innerHTML = `<div class="dispatch-ledger">${filtered.map(p => renderDispatchRow(p)).join('')}</div>`;
      }
    }

    function resetAll() {
      state.q = '';
      state.platform = 'all';
      state.type = 'all';
      state.os = 'all';
      state.diff = 'all';
      state.tag = 'all';
      if (searchEl) searchEl.value = '';
      if (platEl) platEl.value = 'all';
      if (typeEl) typeEl.value = 'all';
      if (osEl) osEl.value = 'all';
      if (diffEl) diffEl.value = 'all';
      if (tagEl) tagEl.value = 'all';
      draw();
    }

    searchEl?.addEventListener('input', (e) => { state.q = e.target.value; draw(); });
    platEl?.addEventListener('change', (e) => { state.platform = e.target.value; draw(); });
    typeEl?.addEventListener('change', (e) => { state.type = e.target.value; draw(); });
    osEl?.addEventListener('change', (e) => { state.os = e.target.value; draw(); });
    diffEl?.addEventListener('change', (e) => { state.diff = e.target.value; draw(); });
    tagEl?.addEventListener('change', (e) => { state.tag = e.target.value; draw(); });
    resetEl?.addEventListener('click', resetAll);
    viewLedgerBtn?.addEventListener('click', () => { state.view = 'ledger'; draw(); });
    viewCardsBtn?.addEventListener('click', () => { state.view = 'cards'; draw(); });

    draw();
  }

  function renderArchive(allPosts, category) {
    const items = allPosts.filter(p => p.category === category);
    renderSpotlight(allPosts, category);

    const content = document.getElementById('archive-content');
    const countEl = document.getElementById('archive-count');
    const searchEl = document.getElementById('archive-search');
    const tagEl = document.getElementById('archive-tag');
    const resetEl = document.getElementById('archive-reset');
    if (!content) return;

    const isLabNotes = category === 'lab-notes';

    const params = new URLSearchParams(window.location.search);
    const state = {
      q: params.get('q') || '',
      tag: params.get('tag') || 'all',
      type: params.get('type') || 'all'
    };

    if (isLabNotes) {
      const noteTypes = [...new Set(items.map(p => p.note_type).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b));
      noteTypes.forEach(t => tagEl?.add(new Option(t, t)));
    } else {
      const tags = new Set();
      items.forEach(p => (p.tags || []).forEach(t => { if (t) tags.add(t); }));
      [...tags]
        .sort((a, b) => a.localeCompare(b))
        .forEach(t => tagEl?.add(new Option(`#${t}`, t)));
    }

    if (searchEl) searchEl.value = state.q;
    const storedFilter = isLabNotes ? state.type : state.tag;
    if (tagEl && [...tagEl.options].some(o => o.value === storedFilter)) tagEl.value = storedFilter;

    function syncUrl() {
      const next = new URLSearchParams();
      if (state.q) next.set('q', state.q);
      if (isLabNotes) {
        if (state.type !== 'all') next.set('type', state.type);
      } else if (state.tag !== 'all') {
        next.set('tag', state.tag);
      }
      const qs = next.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''));
    }

    function draw() {
      syncUrl();

      const query = state.q.trim().toLowerCase();
      const filtered = items.filter(p => {
        if (isLabNotes) {
          if (state.type !== 'all' && p.note_type !== state.type) return false;
        } else if (state.tag !== 'all' && !(p.tags || []).includes(state.tag)) {
          return false;
        }
        if (query) {
          const hay = `${p.title} ${p.excerpt} ${p.note_type || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      });

      if (countEl) countEl.textContent = `Showing ${filtered.length} of ${items.length} posts`;

      if (!filtered.length) {
        content.innerHTML = `<div class="empty-box">No posts match your filter.</div>`;
        return;
      }

      content.innerHTML = `<div class="dispatch-ledger">${filtered.map(p => renderDispatchRow(p)).join('')}</div>`;
    }

    searchEl?.addEventListener('input', (e) => { state.q = e.target.value; draw(); });
    tagEl?.addEventListener('change', (e) => {
      if (isLabNotes) state.type = e.target.value;
      else state.tag = e.target.value;
      draw();
    });
    resetEl?.addEventListener('click', () => {
      state.q = '';
      state.tag = 'all';
      state.type = 'all';
      if (searchEl) searchEl.value = '';
      if (tagEl) tagEl.value = 'all';
      draw();
    });

    draw();
  }

  function enhanceCodeBlocks(proseEl) {
    const rougeBlocks = Array.from(proseEl.querySelectorAll('div.highlighter-rouge'));
    const standalonePres = Array.from(proseEl.querySelectorAll('pre')).filter(pre => !pre.closest('div.highlighter-rouge') && !pre.closest('.code-shell'));

    const targets = [
      ...rougeBlocks.map(el => ({ container: el, pre: el.querySelector('pre') })),
      ...standalonePres.map(pre => ({ container: pre, pre }))
    ].filter(item => item.pre);

    targets.forEach(({ container, pre }) => {
      if (container.closest('.code-shell')) return;

      let lang = 'TERMINAL';
      const langClass = Array.from(container.classList).find(c => c.startsWith('language-'));
      if (langClass) {
        const raw = langClass.replace('language-', '');
        lang = raw === 'plaintext' ? 'OUTPUT' : raw.toUpperCase();
      } else {
        const codeEl = pre.querySelector('code');
        const codeLang = codeEl && Array.from(codeEl.classList).find(c => c.startsWith('language-'));
        if (codeLang) lang = codeLang.replace('language-', '').toUpperCase();
      }

      const codeText = (pre.querySelector('code') || pre).textContent || '';
      const lineCount = codeText.replace(/\n$/, '').split(/\r?\n/).length;

      const shell = document.createElement('div');
      shell.className = 'code-shell';

      const header = document.createElement('div');
      header.className = 'code-shell-header';
      header.innerHTML = `
        <div class="code-shell-meta">
          <span class="code-lang-pill">${escapeHtml(lang)}</span>
          <span class="code-line-count">${lineCount} line${lineCount === 1 ? '' : 's'}</span>
        </div>
        <button type="button" class="code-copy-btn" aria-label="Copy code to clipboard">
          <i class="far fa-copy" aria-hidden="true"></i>
          <span>Copy</span>
        </button>
      `;

      container.parentNode.insertBefore(shell, container);
      shell.appendChild(header);
      shell.appendChild(container);

      const copyBtn = header.querySelector('.code-copy-btn');
      copyBtn?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(codeText.trimEnd());
          copyBtn.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i><span>Copied</span>';
          setTimeout(() => {
            copyBtn.innerHTML = '<i class="far fa-copy" aria-hidden="true"></i><span>Copy</span>';
          }, 1800);
        } catch (_) {}
      });

      if (lineCount > 22 || pre.scrollHeight > 440) {
        shell.classList.add('is-collapsed');
        const bar = document.createElement('div');
        bar.className = 'code-expand-bar';
        bar.innerHTML = `<button type="button" class="code-expand-btn"><i class="fas fa-chevron-down" aria-hidden="true"></i> Expand (${lineCount} lines)</button>`;
        shell.appendChild(bar);

        const expandBtn = bar.querySelector('.code-expand-btn');
        expandBtn?.addEventListener('click', () => {
          const collapsed = shell.classList.toggle('is-collapsed');
          expandBtn.innerHTML = collapsed
            ? `<i class="fas fa-chevron-down" aria-hidden="true"></i> Expand (${lineCount} lines)`
            : `<i class="fas fa-chevron-up" aria-hidden="true"></i> Collapse`;
        });
      }
    });
  }

  function enhanceTables(proseEl) {
    proseEl.querySelectorAll('table').forEach(table => {
      if (table.closest('.table-scroll')) return;
      const wrap = document.createElement('div');
      wrap.className = 'table-scroll';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });
  }

  function enhanceImages(proseEl) {
    proseEl.querySelectorAll('img').forEach(img => {
      img.setAttribute('tabindex', '0');
      img.setAttribute('role', 'button');
      img.setAttribute('title', 'Click to zoom');

      const openZoom = () => {
        let caption = '';
        const parent = img.parentElement;
        const nextEl = parent && parent.tagName === 'P' ? parent.nextElementSibling : img.nextElementSibling;
        if (nextEl && (nextEl.tagName === 'FIGCAPTION' || nextEl.classList.contains('blog-image-caption'))) {
          caption = nextEl.textContent.trim();
        }
        openLightbox({
          src: img.getAttribute('src'),
          alt: img.getAttribute('alt'),
          title: img.getAttribute('alt') || 'Image Preview',
          subtitle: caption || 'Article Figure',
          caption: ''
        });
      };

      img.addEventListener('click', openZoom);
      img.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openZoom();
        }
      });
    });
  }

  function initArticleToc(proseEl) {
    const desktopNav = document.getElementById('article-toc-nav');
    const mobileNav = document.getElementById('mobile-toc-nav');
    const sidebar = document.getElementById('toc-sidebar');
    const mobileDetails = document.getElementById('mobile-toc-details');
    if (!desktopNav && !mobileNav) return;

    const headings = Array.from(proseEl.querySelectorAll('h1, h2, h3, h4'));
    if (!headings.length) {
      if (sidebar) sidebar.style.display = 'none';
      if (mobileDetails) mobileDetails.style.display = 'none';
      return;
    }

    const minLevel = headings.reduce((m, h) => Math.min(m, parseInt(h.tagName[1], 10)), 6);
    const usedIds = new Set();

    const linksHtml = headings.map((h, idx) => {
      let id = h.id || h.textContent.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-') || `sec-${idx}`;
      while (usedIds.has(id)) id += `-${idx}`;
      usedIds.add(id);
      h.id = id;

      const label = h.textContent.trim();

      if (!h.querySelector('.heading-anchor')) {
        const anchor = document.createElement('button');
        anchor.type = 'button';
        anchor.className = 'heading-anchor';
        anchor.setAttribute('aria-label', `Copy link to ${label}`);
        anchor.textContent = '#';
        anchor.addEventListener('click', () => {
          const url = `${window.location.origin}${window.location.pathname}#${id}`;
          navigator.clipboard?.writeText(url).catch(() => {});
          window.history.replaceState(null, '', `#${id}`);
        });
        h.appendChild(anchor);
      }

      const relLevel = Math.min(4, Math.max(1, parseInt(h.tagName[1], 10) - minLevel + 1));
      return `<a href="#${escapeHtml(id)}" class="toc-link toc-level-${relLevel}" data-toc-target="${escapeHtml(id)}">${escapeHtml(label)}</a>`;
    }).join('');

    if (desktopNav) desktopNav.innerHTML = linksHtml;
    if (mobileNav) {
      mobileNav.innerHTML = linksHtml;
      mobileNav.querySelectorAll('a').forEach(a => {
        a.addEventListener('click', () => {
          if (mobileDetails) mobileDetails.open = false;
        });
      });
    }

    const allLinks = Array.from(document.querySelectorAll('.toc-link[data-toc-target]'));
    const updateActive = () => {
      let current = headings[0];
      for (const h of headings) {
        if (h.getBoundingClientRect().top <= 130) current = h;
      }
      allLinks.forEach(l => l.classList.toggle('is-active', current && l.getAttribute('data-toc-target') === current.id));
    };

    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
  }

  function renderRelatedPosts(allPosts) {
    const article = document.querySelector('article[data-post-url]');
    const section = document.getElementById('related-posts-section');
    const grid = document.getElementById('related-posts-grid');
    if (!article || !section || !grid) return;

    const currentUrl = article.getAttribute('data-post-url');
    const currentCat = article.getAttribute('data-post-category');
    const currentTags = new Set((article.getAttribute('data-post-tags') || '').split(',').map(t => t.trim()).filter(Boolean));

    const scored = allPosts
      .filter(p => p.url !== currentUrl)
      .map(p => {
        let score = p.category === currentCat ? 2 : 0;
        (p.tags || []).forEach(t => { if (currentTags.has(t)) score += 3; });
        return { post: p, score };
      })
      .sort((a, b) => b.score - a.score || new Date(b.post.date) - new Date(a.post.date))
      .slice(0, 3);

    if (!scored.length) return;
    section.hidden = false;
    grid.innerHTML = scored.map(item => renderDispatchRow(item.post, { showCategory: true })).join('');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const posts = await getPostsData();
    const blogView = document.querySelector('[data-blog-page]')?.getAttribute('data-blog-page');

    if (blogView === 'landing') renderBlogLanding(posts);
    else if (blogView === 'writeups') renderWriteupsExplorer(posts);
    else if (blogView === 'exam-reviews') renderArchive(posts, 'exam-reviews');
    else if (blogView === 'lab-notes') renderArchive(posts, 'lab-notes');

    const proseEl = document.getElementById('article-prose');
    if (proseEl) {
      enhanceCodeBlocks(proseEl);
      enhanceTables(proseEl);
      enhanceImages(proseEl);
      initArticleToc(proseEl);
      renderRelatedPosts(posts);
    }
  });
})();
