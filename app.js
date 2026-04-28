(() => {
  'use strict';

  const STORAGE_KEY = 'english_daily_progress';
  const state = { curriculum: null, currentDay: 1, progress: {} };

  const escapeHtml = s => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');

  function todayDayNum() {
    if (!state.curriculum?.start_anchor_date) return 1;
    const anchor = new Date(state.curriculum.start_anchor_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0); anchor.setHours(0, 0, 0, 0);
    const diff = Math.floor((today - anchor) / 86400000) + 1;
    return Math.max(1, diff);
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) state.progress = JSON.parse(raw);
    } catch { state.progress = {}; }
  }
  function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
  }

  async function loadCurriculum() {
    const res = await fetch('data/curriculum.json?t=' + Date.now());
    state.curriculum = await res.json();
  }

  function renderDayCard() {
    const days = state.curriculum?.days || [];
    const day = days.find(d => d.day === state.currentDay);
    if (!day) return;
    const root = document.getElementById('dayCard');

    const morningV = day.morning_video || {};
    const eveningV = day.evening_video || {};

    const phrasesHtml = (day.phrases || []).map(p => `
      <div class="phrase-item">
        <div class="phrase-en">${escapeHtml(p.en)}</div>
        <div class="phrase-ko">${escapeHtml(p.ko)}</div>
      </div>
    `).join('');

    const isReview = day.theme && day.theme.includes('복습');

    root.innerHTML = `
      <div class="day-card-head">
        <span class="day-num">DAY ${day.day} / 30</span>
        <span class="day-emoji">${day.emoji || ''}</span>
        <span class="day-theme">${escapeHtml(day.theme)}</span>
      </div>

      <div class="section-title">🎬 아침 추천 영상</div>
      <a class="video-block" href="${escapeHtml(morningV.url_hint || '#')}" target="_blank" rel="noopener">
        <div class="video-title">${escapeHtml(morningV.title || '')}</div>
        <div class="video-meta">${escapeHtml(morningV.channel || '')} · ${escapeHtml(morningV.duration || '')}</div>
      </a>

      <div class="section-title">🎧 저녁 보조 영상</div>
      <a class="video-block" href="${escapeHtml(eveningV.url_hint || '#')}" target="_blank" rel="noopener">
        <div class="video-title">${escapeHtml(eveningV.title || '')}</div>
        <div class="video-meta">${escapeHtml(eveningV.channel || '')} · ${escapeHtml(eveningV.duration || '')}</div>
      </a>

      <div class="section-title">🗣 핵심 표현 ${(day.phrases || []).length}개</div>
      <div class="phrase-list">${phrasesHtml}</div>

      <div class="section-title">🚗 출근길 마음속 시나리오</div>
      <div class="scenario-block">${escapeHtml(day.scenario || '')}</div>

      <div class="section-title">🌙 퇴근길 복습</div>
      <div class="review-block">${escapeHtml(day.evening_review || '')}</div>

      <div class="section-title">✅ 진행</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="nav-arrow" id="markDone" style="width:auto;padding:0 16px;font-size:13px;font-weight:600">
          ${state.progress[day.day] ? '✓ 완료됨 (취소)' : '오늘 완료 처리'}
        </button>
      </div>
    `;

    document.getElementById('markDone').addEventListener('click', () => {
      if (state.progress[day.day]) {
        delete state.progress[day.day];
      } else {
        state.progress[day.day] = new Date().toISOString();
      }
      saveProgress();
      renderDayCard();
      renderGrid();
    });
  }

  function renderGrid() {
    const grid = document.getElementById('dayGrid');
    const days = state.curriculum?.days || [];
    const today = todayDayNum();
    grid.innerHTML = days.map(d => {
      let cls = 'future';
      if (state.progress[d.day]) cls = 'done';
      else if (d.day === today) cls = 'today';
      else if (d.day < today) cls = '';
      if (d.theme && d.theme.includes('복습')) cls += ' review';
      return `<div class="day-cell ${cls}" data-day="${d.day}" title="Day ${d.day}: ${escapeHtml(d.theme)}">${d.day}</div>`;
    }).join('');
    grid.querySelectorAll('.day-cell').forEach(c => {
      c.addEventListener('click', () => {
        state.currentDay = parseInt(c.dataset.day);
        document.getElementById('daySelect').value = state.currentDay;
        renderDayCard();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function renderDaySelect() {
    const sel = document.getElementById('daySelect');
    sel.innerHTML = (state.curriculum?.days || [])
      .map(d => `<option value="${d.day}">Day ${d.day} — ${escapeHtml(d.emoji || '')} ${escapeHtml(d.theme)}</option>`)
      .join('');
    sel.value = state.currentDay;
    sel.addEventListener('change', e => {
      state.currentDay = parseInt(e.target.value);
      renderDayCard();
    });
  }

  function init() {
    loadProgress();
    loadCurriculum().then(() => {
      const params = new URLSearchParams(location.search);
      const dayParam = parseInt(params.get('day'));
      state.currentDay = dayParam || todayDayNum();
      renderDaySelect();
      renderDayCard();
      renderGrid();
      document.getElementById('prevDay').addEventListener('click', () => {
        if (state.currentDay > 1) { state.currentDay--; document.getElementById('daySelect').value = state.currentDay; renderDayCard(); }
      });
      document.getElementById('nextDay').addEventListener('click', () => {
        const max = state.curriculum.days.length;
        if (state.currentDay < max) { state.currentDay++; document.getElementById('daySelect').value = state.currentDay; renderDayCard(); }
      });
    });
  }

  init();
})();
