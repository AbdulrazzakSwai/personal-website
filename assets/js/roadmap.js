(function () {
  'use strict';

  const STORAGE_KEY = 'cyberpath_completed_v1';

  function loadCompleted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveCompleted(set) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
    } catch (_) {}
  }

  document.addEventListener('DOMContentLoaded', () => {
    const nodes = Array.from(document.querySelectorAll('.path-node[data-node-id]'));
    if (!nodes.length) return;

    const completed = loadCompleted();
    const progressBar = document.getElementById('roadmap-progress-bar');
    const progressText = document.getElementById('roadmap-progress-text');
    const filterButtons = Array.from(document.querySelectorAll('[data-roadmap-filter]'));
    const filterCount = document.getElementById('roadmap-filter-count');
    const resetBtn = document.getElementById('roadmap-reset-btn');
    const levels = Array.from(document.querySelectorAll('.roadmap-level'));
    const specTracks = Array.from(document.querySelectorAll('.spec-track'));

    let activeFilter = 'all';

    function updateProgress() {
      const doneCount = nodes.filter(n => completed.has(n.getAttribute('data-node-id'))).length;
      const total = nodes.length;
      const pct = total ? Math.round((doneCount / total) * 100) : 0;

      if (progressBar) progressBar.style.width = `${pct}%`;
      if (progressText) progressText.textContent = `${doneCount} / ${total} completed (${pct}%)`;

      levels.forEach(lvl => {
        const badge = lvl.querySelector('[data-level-progress]');
        if (!badge) return;
        const lvlNodes = Array.from(lvl.querySelectorAll('.path-node[data-node-id]'));
        const lvlDone = lvlNodes.filter(n => completed.has(n.getAttribute('data-node-id'))).length;
        badge.textContent = `${lvlDone}/${lvlNodes.length} done`;
      });
    }

    function applyFilter() {
      let visibleCount = 0;

      nodes.forEach(node => {
        const tracks = (node.getAttribute('data-track') || '').split(/\s+/).filter(Boolean);
        const isFree = node.getAttribute('data-free') === 'true';

        let match = activeFilter === 'all'
          || (activeFilter === 'free' && isFree)
          || tracks.includes(activeFilter);

        node.hidden = !match;
        if (match) visibleCount++;
      });

      specTracks.forEach(track => {
        const hasVisible = Array.from(track.querySelectorAll('.path-node[data-node-id]')).some(n => !n.hidden);
        track.hidden = !hasVisible;
      });

      levels.forEach(lvl => {
        const hasVisible = Array.from(lvl.querySelectorAll('.path-node[data-node-id]')).some(n => !n.hidden);
        lvl.hidden = !hasVisible;
      });

      if (filterCount) {
        filterCount.textContent = `${visibleCount} of ${nodes.length} steps shown`;
      }
    }

    nodes.forEach(node => {
      const id = node.getAttribute('data-node-id');
      const checkbox = node.querySelector('.path-node-checkbox');
      const isDone = completed.has(id);
      node.classList.toggle('is-completed', isDone);
      if (checkbox) {
        checkbox.checked = isDone;
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) completed.add(id);
          else completed.delete(id);
          node.classList.toggle('is-completed', checkbox.checked);
          saveCompleted(completed);
          updateProgress();
        });
      }
    });

    filterButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-roadmap-filter') || 'all';
        filterButtons.forEach(b => b.classList.toggle('is-active', b === btn));
        applyFilter();
      });
    });

    resetBtn?.addEventListener('click', () => {
      completed.clear();
      saveCompleted(completed);
      nodes.forEach(node => {
        node.classList.remove('is-completed');
        const cb = node.querySelector('.path-node-checkbox');
        if (cb) cb.checked = false;
      });
      updateProgress();
    });

    updateProgress();
    applyFilter();
  });
})();
