(function () {
  'use strict';

  const GITHUB_USERNAME = 'antuotuo4000';
  const ORBIT_PAGE_SIZE = 12;
  const MATRIX_PAGE_SIZE = 16;
  const CLOCK_RING_CIRC = 2 * Math.PI * 9;
  const prefersReducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const SECTORS = [
    { id: 'ui_skills', zh: 'UI 审美技能', en: 'UI Skills', color: '#6d28d9', light: '#8b5cf6', glow: 'rgba(124, 58, 237, 0.24)' },
    { id: 'sim_3d', zh: '3D 与仿真', en: '3D & Sim', color: '#0284c7', light: '#38bdf8', glow: 'rgba(14, 165, 233, 0.24)' },
    { id: 'design_sys', zh: '设计系统', en: 'Design Sys', color: '#2563eb', light: '#60a5fa', glow: 'rgba(59, 130, 246, 0.24)' },
    { id: 'diagram', zh: '图表可视化', en: 'Diagram', color: '#0d9488', light: '#2dd4bf', glow: 'rgba(20, 184, 166, 0.24)' },
    { id: 'video', zh: '视频与演示', en: 'Video', color: '#e11d48', light: '#fb7185', glow: 'rgba(244, 63, 94, 0.22)' },
    { id: 'agents', zh: '智能体与看板', en: 'Agents', color: '#059669', light: '#34d399', glow: 'rgba(16, 185, 129, 0.24)' },
  ];
  const SECTOR_MAP = Object.fromEntries(SECTORS.map((s) => [s.id, s]));

  const state = {
    username: GITHUB_USERNAME,
    repos: [],
    filtered: [],
    primary: 'ALL',
    sub: 'ALL',
    search: '',
    view: 'carousel', // 'carousel' | 'orbit' | 'matrix'
    activeIndex: 0,
    orbitPage: 0,
    orbitAngle: 0,
    orbitAutoPlay: !prefersReducedMotion,
    orbitHoverPaused: false,
    matrixPage: 0,
    tiltMode: true,
    reelMode: false,
    explodeMode: false,
    holoMode: true,
    autoPlay: !prefersReducedMotion,
    autoIntervalMs: 4800,
    clockHoverPaused: false,
    depthScale: 1.1,
    popoverOpen: false,
  };

  const $ = (sel) => document.querySelector(sel);

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function hexToRgba(hex, alpha) {
    if (!hex || !hex.startsWith('#')) return `rgba(124, 58, 237, ${alpha})`;
    const raw = hex.slice(1);
    const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function fmtCompact(num) {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(num);
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function pad3(n) { return String(n).padStart(3, '0'); }

  function showToast(msg) {
    const el = $('#toastPill');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('is-show'), 2200);
  }

  /* =========================================================================
     1. THEME & WEB AUDIO PAGE-TURN SOUND ENGINE
     ========================================================================= */
  const THEME_KEY = 'antuotuo_skill_theme';
  const systemDarkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let themePref = 'light';
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'system' || saved === 'light' || saved === 'dark') themePref = saved;
  } catch (_) {}

  function applyTheme(pref) {
    themePref = pref;
    const eff = pref === 'system' ? (systemDarkQuery?.matches ? 'dark' : 'light') : pref;
    document.documentElement.setAttribute('data-theme', eff);
    const icons = { system: '◐', light: '☀', dark: '☾' };
    const iconEl = $('#themeIcon');
    if (iconEl) iconEl.textContent = icons[pref] || '◐';
    try { localStorage.setItem(THEME_KEY, pref); } catch (_) {}
  }

  const SOUND_KEY = 'antuotuo_skill_sound';
  let soundEnabled = true;
  try {
    if (localStorage.getItem(SOUND_KEY) === '0') soundEnabled = false;
  } catch (_) {}

  let audioCtx = null;
  let rawNoiseBuffer = null;
  let pinkNoiseBuffer = null;

  function ensureAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (audioCtx && !rawNoiseBuffer) {
      const sr = audioCtx.sampleRate;
      const len = Math.floor(sr * 0.34);
      rawNoiseBuffer = audioCtx.createBuffer(1, len, sr);
      const white = rawNoiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) white[i] = Math.random() * 2 - 1;
      pinkNoiseBuffer = audioCtx.createBuffer(1, len, sr);
      const pink = pinkNoiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        pink[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.1848) * 0.22));
      }
    }
    return audioCtx;
  }

  window.addEventListener('pointerdown', () => { if (soundEnabled) ensureAudioContext(); }, { once: true, passive: true });
  window.addEventListener('keydown', () => { if (soundEnabled) ensureAudioContext(); }, { once: true, passive: true });

  function playCardSwitchSound(direction = 1, isAuto = false) {
    if (!soundEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running' || !rawNoiseBuffer || !pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    const gainScale = isAuto ? 0.52 : 0.95;
    const freqScale = (0.95 + Math.random() * 0.1) * (direction >= 0 ? 1.02 : 0.98);
    let outNode = ctx.destination;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const startPan = direction >= 0 ? 0.22 : -0.22;
      panner.pan.setValueAtTime(startPan, now);
      panner.pan.linearRampToValueAtTime(-startPan, now + 0.18);
      panner.connect(ctx.destination);
      outNode = panner;
    }

    const sweepStart = now + 0.025;
    const sweepSrc = ctx.createBufferSource();
    sweepSrc.buffer = pinkNoiseBuffer;
    const sweepBp = ctx.createBiquadFilter();
    sweepBp.type = 'bandpass';
    sweepBp.Q.setValueAtTime(0.75, sweepStart);
    sweepBp.frequency.setValueAtTime(2300 * freqScale, sweepStart);
    sweepBp.frequency.exponentialRampToValueAtTime(880 * freqScale, sweepStart + 0.13);
    const sweepGain = ctx.createGain();
    sweepGain.gain.setValueAtTime(0.0008, sweepStart);
    sweepGain.gain.linearRampToValueAtTime(0.16 * gainScale, sweepStart + 0.042);
    sweepGain.gain.exponentialRampToValueAtTime(0.0008, sweepStart + 0.14);
    sweepSrc.connect(sweepBp);
    sweepBp.connect(sweepGain);
    sweepGain.connect(outNode);
    sweepSrc.start(sweepStart, Math.random() * 0.08, 0.15);

    const settleStart = now + 0.11;
    const settleSrc = ctx.createBufferSource();
    settleSrc.buffer = rawNoiseBuffer;
    const settleBp = ctx.createBiquadFilter();
    settleBp.type = 'bandpass';
    settleBp.Q.setValueAtTime(0.7, settleStart);
    settleBp.frequency.setValueAtTime(520 * freqScale, settleStart);
    settleBp.frequency.exponentialRampToValueAtTime(240 * freqScale, settleStart + 0.075);
    const settleGain = ctx.createGain();
    settleGain.gain.setValueAtTime(0.0008, settleStart);
    settleGain.gain.linearRampToValueAtTime(0.08 * gainScale, settleStart + 0.016);
    settleGain.gain.exponentialRampToValueAtTime(0.0008, settleStart + 0.085);
    settleSrc.connect(settleBp);
    settleBp.connect(settleGain);
    settleGain.connect(outNode);
    settleSrc.start(settleStart, Math.random() * 0.06, 0.095);
  }

  const SVG_SOUND_ON = '<svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const SVG_SOUND_OFF = '<svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  const SVG_GITHUB = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>';

  function updateSoundBtn() {
    const svgWrap = $('#soundSvg');
    if (svgWrap) svgWrap.innerHTML = soundEnabled ? SVG_SOUND_ON : SVG_SOUND_OFF;
  }

  /* =========================================================================
     2. AUTO-REDIRECT & DIRECT JUMP SYSTEM
     ========================================================================= */
  function openSkillSite(repo, preferGithub = false) {
    if (!repo) return;
    const url = preferGithub ? repo.html_url : (repo.primary_url || repo.html_url);
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast(`正在打开 ${repo.name} · ${url.replace(/^https?:\/\//, '').replace(/\/$/, '')}`);
  }

  let redirectTimer = null;
  function triggerAutoRedirect(repo, delayMs = 1300) {
    if (!repo) return;
    const overlay = $('#redirectOverlay');
    const url = repo.primary_url || repo.html_url;
    $('#redirectBadge').textContent = `AUTO JUMP · #${pad3(repo.index)} ${repo.category_zh}`;
    $('#redirectTitle').textContent = repo.name;
    $('#redirectUrl').textContent = url;
    const bar = $('#redirectProgressBar');
    bar.style.width = '0%';
    overlay.classList.add('visible');

    const start = performance.now();
    clearInterval(redirectTimer);

    const goNow = () => {
      clearInterval(redirectTimer);
      overlay.classList.remove('visible');
      window.location.href = url;
    };
    const cancel = () => {
      clearInterval(redirectTimer);
      overlay.classList.remove('visible');
      if (window.location.search.includes('go=') || window.location.hash.startsWith('#go/')) {
        history.replaceState(null, '', window.location.pathname);
      }
    };
    $('#redirectNowBtn').onclick = goNow;
    $('#redirectCancelBtn').onclick = cancel;

    redirectTimer = setInterval(() => {
      const pct = Math.min(100, ((performance.now() - start) / delayMs) * 100);
      bar.style.width = `${pct}%`;
      if (pct >= 100) goNow();
    }, 30);
  }

  function checkUrlAutoRedirect() {
    const params = new URLSearchParams(window.location.search);
    let target = params.get('go') || params.get('jump') || params.get('open');
    if (!target && window.location.hash.startsWith('#go/')) {
      target = decodeURIComponent(window.location.hash.slice(4));
    }
    if (!target) return;
    const key = target.trim().toLowerCase();
    const match = state.repos.find(
      (r) =>
        r.name.toLowerCase() === key ||
        r.full_name.toLowerCase() === key ||
        r.short_code.toLowerCase() === key ||
        String(r.index) === key ||
        pad2(r.index) === key ||
        pad3(r.index) === key
    );
    if (match) triggerAutoRedirect(match, 1200);
  }

  /* =========================================================================
     3. LIVE GITHUB STARS SYNC
     ========================================================================= */
  function normalizeUrl(u) {
    if (!u || typeof u !== 'string') return '';
    const t = u.trim();
    if (!t) return '';
    return /^https?:\/\//i.test(t) ? t : `https://${t}`;
  }

  function inferPrimaryId(raw) {
    const hay = `${raw.full_name} ${raw.description || ''} ${(raw.topics || []).join(' ')}`.toLowerCase();
    if (/video|remotion|motion|shot|film|promo|demo/.test(hay)) return 'video';
    if (/diagram|chart|mermaid|svg|graph|statechart/.test(hay)) return 'diagram';
    if (/three|3d|blender|cad|rust.*model|physics|factory|simulat/.test(hay)) return 'sim_3d';
    if (/skill|slop|taste|hig|ui-ux|figma/.test(hay)) return 'ui_skills';
    if (/agent|monitor|intelligence|mcp|lobe/.test(hay)) return 'agents';
    return 'design_sys';
  }

  function mergeLiveRepos(liveList, existing) {
    const byName = new Map(existing.map((r) => [r.full_name.toLowerCase(), r]));
    const visuals = ['tokens', 'fiber3d', 'editorial', 'prism', 'galaxy', 'neural', 'astryx', 'taste'];
    return liveList.map((raw, idx) => {
      const prev = byName.get((raw.full_name || '').toLowerCase());
      const homepage = normalizeUrl(raw.homepage || prev?.homepage || '');
      const htmlUrl = raw.html_url || prev?.html_url;
      const primaryUrl = homepage || htmlUrl;
      const displayHost = primaryUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '');
      if (prev) {
        return {
          ...prev,
          index: idx + 1,
          homepage,
          primary_url: primaryUrl,
          display_host: displayHost,
          description: raw.description || prev.description,
          stargazers_count: raw.stargazers_count ?? prev.stargazers_count,
          forks_count: raw.forks_count ?? prev.forks_count,
        };
      }
      const pId = inferPrimaryId(raw);
      const sec = SECTOR_MAP[pId] || SECTORS[0];
      return {
        id: raw.id || idx + 1,
        index: idx + 1,
        name: raw.name,
        short_code: raw.name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'SKILL',
        full_name: raw.full_name,
        owner: raw.owner?.login || 'github',
        owner_avatar: raw.owner?.avatar_url || '',
        html_url: htmlUrl,
        homepage,
        primary_url: primaryUrl,
        display_host: displayHost,
        description: raw.description || 'GitHub starred repository & developer skill.',
        zh_title: raw.name,
        zh_desc: raw.description || '来自 GitHub 收藏的前沿 Skill / 网站项目。',
        primary_id: pId,
        category: sec.en,
        category_zh: sec.zh,
        sub_id: raw.language ? `lang_${raw.language.toLowerCase()}` : 'general',
        sub_zh: raw.language || '通用技能',
        visual: visuals[idx % visuals.length],
        theme: sec.color,
        theme_light: sec.light,
        glow: sec.glow,
        accent: sec.light,
        badge: (raw.language || 'SKILL').toUpperCase(),
        language: raw.language || 'Markdown',
        stargazers_count: raw.stargazers_count || 0,
        forks_count: raw.forks_count || 0,
        topics: Array.isArray(raw.topics) ? raw.topics : [],
      };
    });
  }

  async function syncFromGithub(silent = false) {
    const btn = $('#btnSyncGithub');
    btn?.classList.add('syncing');
    if (!silent) showToast(`正在从 GitHub 同步 @${state.username} 的最新收藏…`);
    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(state.username)}/starred?per_page=100`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const list = await res.json();
      if (Array.isArray(list) && list.length) {
        state.repos = mergeLiveRepos(list, state.repos);
        try { localStorage.setItem('antuotuo_skill_cache_v2', JSON.stringify({ ts: Date.now(), repos: state.repos })); } catch (_) {}
        applyFilters(true);
        renderAll(false);
        if (!silent) showToast(`同步完成：共 ${state.repos.length} 个 GitHub 收藏项目`);
      }
    } catch (err) {
      if (!silent) showToast(`已使用本地缓存快照（API 暂不可达）`);
    } finally {
      btn?.classList.remove('syncing');
    }
  }

  /* =========================================================================
     4. FILTERING & TWO-LEVEL HEADER CATEGORY POPOVER
     ========================================================================= */
  function applyFilters(resetIndex = true) {
    const q = state.search.trim().toLowerCase();
    state.filtered = state.repos.filter((r) => {
      if (state.primary !== 'ALL' && r.primary_id !== state.primary) return false;
      if (state.sub === '__has_site__') {
        if (!r.homepage) return false;
      } else if (state.sub !== 'ALL' && r.sub_id !== state.sub) {
        return false;
      }
      if (!q) return true;
      const hay = [
        r.name, r.short_code, r.full_name, r.owner, r.zh_title, r.zh_desc,
        r.description, r.category, r.category_zh, r.sub_zh, r.language,
        ...(r.topics || []),
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
    if (resetIndex || state.activeIndex >= state.filtered.length) {
      state.activeIndex = 0;
    }
    state.orbitPage = Math.floor(state.activeIndex / ORBIT_PAGE_SIZE);
    state.matrixPage = Math.floor(state.activeIndex / MATRIX_PAGE_SIZE);
  }

  function setPopoverOpen(open) {
    state.popoverOpen = open;
    $('#searchComboWrap').classList.toggle('is-open', open);
    $('#btnFilterTrigger').setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function renderHeaderFilterPopover() {
    const pCounts = {};
    const subMap = new Map();
    let siteCount = 0;

    for (const r of state.repos) {
      pCounts[r.primary_id] = (pCounts[r.primary_id] || 0) + 1;
      if (r.homepage) siteCount++;
      if (state.primary === 'ALL' || r.primary_id === state.primary) {
        const prev = subMap.get(r.sub_id) || { id: r.sub_id, zh: r.sub_zh, count: 0 };
        prev.count++;
        subMap.set(r.sub_id, prev);
      }
    }

    // Level 1 categories
    let pHtml = `<button type="button" data-p="ALL" class="cat-pill-btn ${state.primary === 'ALL' ? 'is-active-all' : ''}">全部 <span class="font-mono-num" style="font-size:10px;opacity:.75;">${state.repos.length}</span></button>`;
    for (const sec of SECTORS) {
      const act = state.primary === sec.id;
      pHtml += `<button type="button" data-p="${sec.id}" class="cat-pill-btn ${act ? 'is-active' : ''}" style="${act ? `background:${sec.color};` : ''}">${esc(sec.zh)} <span class="font-mono-num" style="font-size:10px;opacity:.78;">${pCounts[sec.id] || 0}</span></button>`;
    }
    $('#categoryNav').innerHTML = pHtml;

    // Level 2 sub-categories
    const parentTotal = state.primary === 'ALL' ? state.repos.length : (pCounts[state.primary] || 0);
    let sHtml = `<button type="button" data-s="ALL" class="sub-chip ${state.sub === 'ALL' ? 'is-active' : ''}">全部细分 <span class="font-mono-num" style="opacity:.75;">${parentTotal}</span></button>`;
    sHtml += `<button type="button" data-s="__has_site__" class="sub-chip ${state.sub === '__has_site__' ? 'is-active' : ''}">带独立官网 ↗ <span class="font-mono-num" style="opacity:.75;">${siteCount}</span></button>`;
    for (const sub of subMap.values()) {
      sHtml += `<button type="button" data-s="${esc(sub.id)}" class="sub-chip ${state.sub === sub.id ? 'is-active' : ''}">${esc(sub.zh)} <span class="font-mono-num" style="opacity:.75;">${sub.count}</span></button>`;
    }
    $('#subCategoryNav').innerHTML = sHtml;

    // Trigger pill badge
    const hasFilter = state.primary !== 'ALL' || state.sub !== 'ALL';
    $('#btnFilterTrigger').classList.toggle('has-filter', hasFilter);
    if (!hasFilter) {
      $('#filterTriggerLabel').textContent = '全部类别';
      $('#filterTriggerDot').style.background = 'var(--ink-3)';
    } else if (state.sub === '__has_site__') {
      $('#filterTriggerLabel').textContent = '独立官网 ↗';
      $('#filterTriggerDot').style.background = '#38bdf8';
    } else if (state.sub !== 'ALL' && subMap.has(state.sub)) {
      $('#filterTriggerLabel').textContent = subMap.get(state.sub).zh;
      $('#filterTriggerDot').style.background = (SECTOR_MAP[state.primary]?.light) || '#a78bfa';
    } else {
      const sec = SECTOR_MAP[state.primary];
      $('#filterTriggerLabel').textContent = sec ? sec.zh : '筛选中';
      $('#filterTriggerDot').style.background = sec ? sec.light : '#a78bfa';
    }

    $('#popoverSubScope').textContent = `${subMap.size} GROUPS`;
    $('#popoverStatusText').textContent = `当前范围：共 ${state.filtered.length} / ${state.repos.length} 个 Skill`;
    $('#searchCountBadge').textContent = String(state.filtered.length);

    const hasAny = hasFilter || state.search.trim().length > 0;
    $('#btnClearSearch').classList.toggle('hidden', !hasAny);
    $('#btnPopoverReset').classList.toggle('hidden', !hasAny);

    // Quick-match chips when searching
    const q = state.search.trim();
    if (q && state.filtered.length > 0) {
      $('#quickMatchSection').classList.remove('hidden');
      const topN = state.filtered.slice(0, 6);
      $('#quickMatchHint').textContent = `前 ${topN.length} / ${state.filtered.length} 条`;
      $('#quickMatchList').innerHTML = topN.map((r, idx) => `
        <button type="button" data-quick-idx="${idx}" class="quick-match-chip" title="点击立即跳转 ${esc(r.display_host)}">
          <span class="font-mono-num" style="font-weight:800;color:${r.theme_light};">${esc(r.short_code)}</span>
          <span class="truncate" style="max-width:130px;">${esc(r.name)}</span>
          <span style="font-size:10px;opacity:.7;">↗</span>
        </button>
      `).join('');
    } else {
      $('#quickMatchSection').classList.add('hidden');
      $('#quickMatchList').innerHTML = '';
    }
  }

  /* =========================================================================
     5. PARALLAX CARD HTML BUILDER (5:7 POKER RATIO)
     ========================================================================= */
  function buildParallaxStageHTML(repo, variant, idx) {
    const isCompact = variant === 'orbit' || variant === 'matrix';
    const stageCls = `px-stage ${variant === 'hero' ? 'card-viz' : (variant === 'orbit' ? 'orbit-viz' : 'matrix-viz')} ${isCompact ? 'px-compact' : ''}`;
    const siteTag = repo.homepage ? 'WEB ↗' : 'GITHUB';
    const layerTags = variant === 'hero'
      ? {
          l0: `<span class="px-layer-tag"><span class="px-tag-dot" style="background:#64748b;"></span>L0 · BLUEPRINT</span>`,
          l1: `<span class="px-layer-tag"><span class="px-tag-dot" style="background:${repo.theme_light};"></span>L1 · ARTWORK</span>`,
          l2: `<span class="px-layer-tag"><span class="px-tag-dot" style="background:#f59e0b;"></span>L2 · BADGE</span>`,
          l3: `<span class="px-layer-tag"><span class="px-tag-dot" style="background:#38bdf8;"></span>L3 · HUD</span>`,
          fx: `<span class="px-layer-tag"><span class="px-tag-dot" style="background:#c084fc;"></span>FX · HOLO FOIL</span>`,
        }
      : { l0: '', l1: '', l2: '', l3: '', fx: '' };

    return `
      <div class="${stageCls}" style="--px-depth:${state.depthScale.toFixed(2)}; --bp-tint:${hexToRgba(repo.theme_light, 0.30)};">
        <div class="px-layer px-l0">
          <div class="px-l0-mask"><div class="px-bp-plane"></div></div>
          ${layerTags.l0}
        </div>
        <div class="px-layer px-l1">
          <canvas class="px-art-canvas" data-visual="${esc(repo.visual)}" data-accent="${esc(repo.theme_light)}" data-seed="${repo.index}" data-variant="${variant}" data-card-idx="${idx}"></canvas>
          ${layerTags.l1}
        </div>
        <div class="px-layer px-l2">
          <span class="font-mono-num px-l2-emblem">${esc(repo.badge)}</span>
          ${layerTags.l2}
        </div>
        <div class="px-layer px-l3">
          <div class="px-l3-bar">
            <span class="font-mono-num px-hud-pill">${siteTag}</span>
            <span class="font-mono-num px-hud-badge">★ ${fmtCompact(repo.stargazers_count)}</span>
          </div>
          <div class="px-l3-bar px-hud-foot font-mono-num">
            <span>#${pad3(repo.index)}</span>
            <span>${esc(repo.language)}</span>
          </div>
          ${layerTags.l3}
        </div>
        <div class="px-foil" aria-hidden="true">
          <div class="px-foil-prism"></div>
          <div class="px-foil-glare"></div>
          <div class="px-foil-grid"></div>
          ${layerTags.fx}
        </div>
      </div>
    `;
  }

  function buildHeroCardInnerHTML(repo, idx) {
    return `
      <div class="hero-card-3d" style="--card-theme:${repo.theme}; --card-theme-light:${repo.theme_light}; --card-glow-strong:${repo.glow};">
        <div class="card-slab-depth" aria-hidden="true"></div>
        ${buildParallaxStageHTML(repo, 'hero', idx)}
        <div class="card-info-plane">
          <div>
            <div class="card-cat-row">
              <span class="card-cat-badge" style="background:${repo.theme};">${esc(repo.category_zh)}</span>
              <span class="font-mono-num card-stars-pill">${esc(repo.sub_zh)}</span>
            </div>
            <div class="card-name truncate" title="${esc(repo.full_name)}">${esc(repo.name)}</div>
            <div class="card-zh-sub truncate">${esc(repo.zh_title)}</div>
            <p class="card-desc">${esc(repo.zh_desc)}</p>
          </div>
          <div class="card-footer-bar">
            <span class="font-mono-num card-host truncate">${esc(repo.display_host)}</span>
            <div class="card-jump-actions">
              <a class="card-gh-btn" href="${esc(repo.html_url)}" target="_blank" rel="noopener noreferrer" title="打开 GitHub 仓库" data-stop-card="1">${SVG_GITHUB}</a>
              <span class="card-go-circle" title="点击立即访问官网">↗</span>
            </div>
          </div>
        </div>
        <div class="card-edge-rim" aria-hidden="true"></div>
      </div>
    `;
  }

  function paintCanvases(container) {
    if (!container || !window.SkillVisuals) return;
    container.querySelectorAll('.px-art-canvas').forEach((canvas) => {
      const seed = Number(canvas.dataset.seed || 1) * 0.72;
      window.SkillVisuals.renderVisual(
        canvas,
        canvas.dataset.visual,
        seed,
        { motion: 0.65, color: 0.5, intensity: 0.84 },
        canvas.dataset.accent
      );
    });
  }

  /* =========================================================================
     6. VIEW 1: 3-CARD CLOCK-DIAL 3D PARALLAX CAROUSEL
     ========================================================================= */
  const carouselNodeMap = new Map();
  let heroCardSlots = [];
  let lastCarouselListRef = null;
  let lastCarouselActiveIdx = 0;
  let captionTimer = null;

  const heroTilt = { active: false, tx: 0, ty: 0, cx: 0, cy: 0, reelPhase: 0.78 };

  function applyCard3DPose(wrapper, nx, ny, exploded, maxDegX, maxDegY) {
    if (!wrapper) return;
    const inner = wrapper.querySelector('.hero-card-3d');
    const stage = wrapper.querySelector('.px-stage');
    if (!inner || !stage) return;

    wrapper.classList.toggle('is-exploded', exploded);
    let rx, ry, rz = 0, sc = 1;
    if (exploded) {
      rx = 22 - ny * 13;
      ry = -28 + nx * 15;
      rz = 3.2;
      sc = 0.87;
    } else {
      rx = -ny * maxDegX;
      ry = nx * maxDegY;
    }

    inner.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    inner.style.setProperty('--tilt-sy', `${(-ry * 1.15).toFixed(1)}px`);
    inner.style.setProperty('--tilt-sx', `${(rx * 0.95).toFixed(1)}px`);

    const gx = (50 + nx * 38).toFixed(1) + '%';
    const gy = (50 + ny * 38).toFixed(1) + '%';
    const angle = (124 + nx * 42 - ny * 26).toFixed(1) + 'deg';
    const intensity = Math.min(1, Math.hypot(nx, ny));

    stage.style.setProperty('--px-x', nx.toFixed(4));
    stage.style.setProperty('--px-y', ny.toFixed(4));
    stage.style.setProperty('--px-depth', state.depthScale.toFixed(2));
    stage.style.setProperty('--px-gx', gx);
    stage.style.setProperty('--px-gy', gy);
    stage.style.setProperty('--px-angle', angle);
    stage.style.setProperty('--px-foil-op', (0.18 + intensity * 0.44).toFixed(3));
    stage.style.setProperty('--px-glare-op', (0.20 + intensity * 0.50).toFixed(3));
    inner.style.setProperty('--px-angle', angle);
  }

  function resetSideCardPose(wrapper) {
    if (!wrapper) return;
    wrapper.classList.remove('is-exploded', 'px-is-live');
    const inner = wrapper.querySelector('.hero-card-3d');
    const stage = wrapper.querySelector('.px-stage');
    if (inner) {
      inner.style.transform = '';
      inner.style.setProperty('--tilt-sy', '0px');
      inner.style.setProperty('--tilt-sx', '0px');
    }
    if (stage) {
      stage.style.setProperty('--px-x', '0');
      stage.style.setProperty('--px-y', '0');
      stage.style.setProperty('--px-foil-op', '0.12');
      stage.style.setProperty('--px-glare-op', '0.14');
    }
  }

  function getCardWidth() {
    const first = heroCardSlots[0];
    if (first && first.offsetWidth > 0) return first.offsetWidth;
    return window.innerWidth >= 768 ? 290 : Math.min(254, Math.max(214, window.innerWidth * 0.56));
  }

  function setNodeTransformForEff(node, eff, isDragging) {
    const cardW = getCardWidth();
    const isDesktop = window.innerWidth >= 768;
    const explodeSpread = state.explodeMode ? 1.24 : 1.0;
    const dialRadius = (isDesktop ? cardW * 3.1 : cardW * 2.55) * explodeSpread;
    const stepRad = isDesktop ? 0.30 : 0.34;
    const absEff = Math.abs(eff);
    const isCenter = absEff < 0.35;

    node.classList.toggle('is-dragging', isDragging);
    node.classList.toggle('is-center', isCenter);
    node.classList.toggle('is-side', absEff >= 0.35 && absEff <= 1.6);

    if (!isCenter) resetSideCardPose(node);

    if (absEff > 2.25) {
      node.style.opacity = '0';
      node.style.visibility = 'hidden';
      node.style.pointerEvents = 'none';
      node.style.zIndex = '1';
      const angle = Math.sign(eff) * 2.35 * stepRad;
      const tx = Math.sin(angle) * dialRadius;
      const ty = (1 - Math.cos(angle)) * dialRadius * 0.62;
      const rot = Math.sign(eff) * 2.35 * (isDesktop ? 7.5 : 8.5);
      node.style.transform = `translate3d(calc(-50% + ${tx.toFixed(1)}px), calc(-50% + ${ty.toFixed(1)}px), -140px) scale(0.76) rotate(${rot.toFixed(2)}deg)`;
      return;
    }

    const angle = eff * stepRad;
    const tx = Math.sin(angle) * dialRadius;
    const ty = (1 - Math.cos(angle)) * dialRadius * 0.62;
    const tz = isCenter ? 0 : (-absEff * 60);
    const rot = eff * (isDesktop ? 7.5 : 8.5);
    const sideRotY = isCenter ? 0 : Math.max(-18, Math.min(18, -eff * 10));
    const scale = Math.max(0.75, 1 - absEff * (isDesktop ? 0.12 : 0.13));
    let opacity = absEff < 0.04
      ? 1
      : (absEff <= 1.15 ? Math.max(0.72, 1 - absEff * 0.24) : Math.max(0, 0.72 - (absEff - 1.15) * 0.85));
    if (state.explodeMode && !isCenter) opacity *= 0.44;

    node.style.visibility = 'visible';
    node.style.opacity = opacity === 1 ? '1' : opacity.toFixed(3);
    node.style.pointerEvents = absEff <= 1.35 ? 'auto' : 'none';
    node.style.zIndex = String(Math.round(30 - absEff * 10));
    node.style.transform = `translate3d(calc(-50% + ${tx.toFixed(1)}px), calc(-50% + ${ty.toFixed(1)}px), ${tz.toFixed(1)}px) scale(${scale.toFixed(3)}) rotateY(${sideRotY.toFixed(2)}deg) rotate(${rot.toFixed(2)}deg)`;
  }

  function applyCarouselTransforms(dragProgress, isDragging) {
    heroCardSlots.forEach((node) => {
      const diff = Number(node.dataset.diff);
      setNodeTransformForEff(node, diff + dragProgress, isDragging);
    });
  }

  function renderCarouselCards() {
    const stage = $('#carouselStage');
    const list = state.filtered;
    const total = list.length;
    if (!total) {
      stage.innerHTML = '';
      carouselNodeMap.clear();
      heroCardSlots = [];
      return;
    }

    const listChanged = list !== lastCarouselListRef;
    if (listChanged) {
      stage.innerHTML = '';
      carouselNodeMap.clear();
      lastCarouselListRef = list;
      lastCarouselActiveIdx = state.activeIndex;
    }

    let stepDelta = state.activeIndex - lastCarouselActiveIdx;
    if (stepDelta > total / 2) stepDelta -= total;
    if (stepDelta < -total / 2) stepDelta += total;
    lastCarouselActiveIdx = state.activeIndex;

    const radius = Math.min(3, Math.floor((total - 1) / 2));
    const needed = new Map();
    if (total === 1) {
      needed.set(0, 0);
    } else if (total === 2) {
      needed.set(state.activeIndex, 0);
      needed.set((state.activeIndex + 1) % 2, 1);
    } else {
      for (let diff = -radius; diff <= radius; diff++) {
        const idx = ((state.activeIndex + diff) % total + total) % total;
        if (!needed.has(idx)) needed.set(idx, diff);
      }
    }

    for (const [idx, node] of carouselNodeMap.entries()) {
      if (!needed.has(idx)) {
        node.remove();
        carouselNodeMap.delete(idx);
      }
    }

    const newlyCreated = [];
    for (const [idx, diff] of needed.entries()) {
      let node = carouselNodeMap.get(idx);
      if (!node) {
        const repo = list[idx];
        node = document.createElement('article');
        node.className = 'hero-card';
        node.dataset.idx = String(idx);
        node.dataset.diff = String(diff);
        node.style.setProperty('--card-theme', repo.theme);
        node.innerHTML = buildHeroCardInnerHTML(repo, idx);
        stage.appendChild(node);
        carouselNodeMap.set(idx, node);
        const startEff = listChanged ? diff : (diff + Math.max(-2, Math.min(2, stepDelta)));
        setNodeTransformForEff(node, startEff, true);
        newlyCreated.push(node);
      } else {
        node.dataset.diff = String(diff);
      }
    }

    heroCardSlots = Array.from(carouselNodeMap.values());
    if (newlyCreated.length) {
      paintCanvases(stage);
      if (!listChanged) void stage.offsetWidth;
    }
    applyCarouselTransforms(0, false);

    const activeNode = carouselNodeMap.get(state.activeIndex);
    if (activeNode) {
      applyCard3DPose(activeNode, heroTilt.cx, heroTilt.cy, state.explodeMode, 14, 16);
    }
  }

  function updateCaption(animate) {
    if (!state.filtered.length) return;
    const r = state.filtered[state.activeIndex];
    $('#ambientGlow').style.setProperty('--glow-color', r.glow);
    document.documentElement.style.setProperty('--clock-accent', r.theme_light);

    const applyText = () => {
      $('#captionNum').textContent = pad3(state.activeIndex + 1);
      $('#captionMeta').textContent = `${r.full_name} · ${r.category_zh} / ${r.sub_zh} · ★ ${fmtCompact(r.stargazers_count)}`;
      $('#captionHeadline').textContent = `${r.name} — ${r.zh_title}`;
      const linkEl = $('#captionDirectLink');
      linkEl.href = r.primary_url;
      linkEl.textContent = `${r.display_host} ↗`;
      $('#captionSub').textContent = r.zh_desc;
    };

    if (!animate) {
      $('#carouselCaption').classList.remove('is-swapping');
      applyText();
      return;
    }
    clearTimeout(captionTimer);
    $('#carouselCaption').classList.add('is-swapping');
    captionTimer = setTimeout(() => {
      applyText();
      $('#carouselCaption').classList.remove('is-swapping');
    }, 105);
  }

  /* =========================================================================
     7. VIEW 2: PANORAMIC 3D ORBIT
     ========================================================================= */
  let orbitRingEl = null;
  let orbitCardNodes = [];
  let orbitRx = 320;
  let orbitRy = 175;
  let orbitHoveredIdx = -1;

  function renderOrbit() {
    const stage = $('#orbitStage');
    const list = state.filtered;
    if (!list.length) { stage.innerHTML = ''; orbitCardNodes = []; return; }

    const totalPages = Math.max(1, Math.ceil(list.length / ORBIT_PAGE_SIZE));
    if (state.orbitPage >= totalPages) state.orbitPage = 0;

    const start = state.orbitPage * ORBIT_PAGE_SIZE;
    const slice = list.slice(start, start + ORBIT_PAGE_SIZE);
    const cAct = list[state.activeIndex] || slice[0];

    $('#orbitEyebrow').textContent = `THE COMPLETE 3D KIT · ${list.length} GITHUB SKILLS`;
    $('#orbitPageBadge').textContent = `${state.orbitPage + 1} / ${totalPages}`;
    $('#btnOrbitPrevPage').disabled = totalPages <= 1;
    $('#btnOrbitNextPage').disabled = totalPages <= 1;

    const ringHtml = `
      <div class="orbit-ring" id="orbitRing"></div>
      <div class="orbit-core">
        <span class="brand-logo" style="width:32px;height:32px;margin-bottom:4px;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <rect x="6.5" y="7.5" width="3.2" height="9" rx="1.6" fill="currentColor" transform="rotate(-14 6.5 7.5)" />
            <rect x="13.5" y="6.5" width="3.2" height="10" rx="1.6" fill="currentColor" transform="rotate(-14 13.5 6.5)" />
          </svg>
        </span>
        <span class="font-mono-num" style="font-size:9px;font-weight:700;letter-spacing:.12em;color:var(--ink-3);">${list.length} SKILLS</span>
        <span id="orbitCoreCode" class="font-mono-num" style="font-size:11px;font-weight:800;margin-top:2px;color:${cAct.theme_light};">${esc(cAct.short_code)}</span>
      </div>`;

    const cardsHtml = slice.map((r, i) => {
      const globalIdx = start + i;
      return `
        <article class="orbit-card" data-orbit-idx="${globalIdx}" style="--card-theme:${r.theme};" title="点击直接访问 ${esc(r.display_host)}">
          <div class="orbit-card-3d">
            ${buildParallaxStageHTML(r, 'orbit', globalIdx)}
            <div class="orbit-body">
              <div style="min-width:0;overflow:hidden;">
                <span class="card-cat-badge" style="background:${r.theme};font-size:7.5px;padding:1.5px 6px;">${esc(r.category_zh)}</span>
                <div class="orbit-title truncate">${esc(r.name)}</div>
                <p class="orbit-desc">${esc(r.zh_title)}</p>
              </div>
              <div class="card-footer-bar" style="padding-top:4px;margin-top:3px;">
                <span class="font-mono-num truncate" style="font-size:8px;color:var(--ink-3);">★ ${fmtCompact(r.stargazers_count)}</span>
                <span class="card-go-circle" style="width:18px;height:18px;font-size:9px;">↗</span>
              </div>
            </div>
          </div>
        </article>`;
    }).join('');

    stage.innerHTML = ringHtml + cardsHtml;
    orbitRingEl = $('#orbitRing');
    orbitCardNodes = Array.from(stage.querySelectorAll('.orbit-card'));
    paintCanvases(stage);
    updateOrbitGeometry();
    updateOrbitPositions();
    updateOrbitClockUi();
  }

  function updateOrbitGeometry() {
    if (!orbitCardNodes.length) return;
    const stage = $('#orbitStage');
    const rect = stage.getBoundingClientRect();
    const w = rect.width || stage.clientWidth || 960;
    const h = rect.height || stage.clientHeight || 520;
    const sample = orbitCardNodes[0];
    const cardW = sample ? sample.offsetWidth : 140;
    const cardH = sample ? sample.offsetHeight : 196;
    const padX = window.innerWidth <= 768 ? 14 : 26;
    const padY = window.innerWidth <= 768 ? 16 : 26;
    orbitRx = Math.max(84, (w - cardW) / 2 - padX);
    orbitRy = Math.max(86, (h - cardH) / 2 - padY);
    if (orbitRingEl) {
      orbitRingEl.style.width = `${(orbitRx * 2).toFixed(1)}px`;
      orbitRingEl.style.height = `${(orbitRy * 2).toFixed(1)}px`;
    }
  }

  function updateOrbitPositions() {
    if (!orbitCardNodes.length) return;
    const total = orbitCardNodes.length;
    orbitCardNodes.forEach((node, i) => {
      const globalIdx = Number(node.dataset.orbitIdx);
      const theta = -Math.PI / 2 + (i / total) * Math.PI * 2 + state.orbitAngle;
      const x = Math.cos(theta) * orbitRx;
      const y = Math.sin(theta) * orbitRy;
      const depth = (Math.sin(theta) + 1) / 2;
      const isHovered = globalIdx === orbitHoveredIdx;
      const isActive = globalIdx === state.activeIndex;
      const tilt = (isHovered || isActive) ? 0 : Math.cos(theta) * 4.4;
      const depthScale = isHovered ? 1.15 : (isActive ? 1.08 : (0.91 + depth * 0.12));
      const zPx = isHovered ? 60 : Math.round((depth - 0.5) * 90);
      const zIdx = isHovered ? 48 : Math.round(12 + depth * 18);
      node.classList.toggle('is-active', isActive);
      node.style.zIndex = String(zIdx);
      node.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), ${zPx}px) scale(${depthScale.toFixed(3)}) rotate(${tilt.toFixed(2)}deg)`;
    });
  }

  /* =========================================================================
     8. VIEW 3: 4-COLUMN 3D PARALLAX MATRIX FIELD GUIDE
     ========================================================================= */
  function buildPagerHtml(page, totalPages) {
    return `
      <button type="button" data-mp="prev" class="pager-btn" ${page <= 0 ? 'disabled' : ''}>‹ 上一页</button>
      <span class="font-mono-num" style="font-size:12px;font-weight:700;color:var(--ink-2);padding:0 4px;">${page + 1} / ${totalPages}</span>
      <button type="button" data-mp="next" class="pager-btn" ${page >= totalPages - 1 ? 'disabled' : ''}>下一页 ›</button>
    `;
  }

  function renderMatrix() {
    const grid = $('#matrixGrid');
    const list = state.filtered;
    if (!list.length) { grid.innerHTML = ''; return; }
    const totalPages = Math.max(1, Math.ceil(list.length / MATRIX_PAGE_SIZE));
    if (state.matrixPage >= totalPages) state.matrixPage = 0;

    const start = state.matrixPage * MATRIX_PAGE_SIZE;
    const slice = list.slice(start, start + MATRIX_PAGE_SIZE);

    $('#matrixEyebrow').textContent = `3D PARALLAX MATRIX · ${start + 1}–${start + slice.length} / ${list.length}`;
    const pagerHtml = buildPagerHtml(state.matrixPage, totalPages);
    $('#matrixPagerTop').innerHTML = pagerHtml;
    $('#matrixPagerBottom').innerHTML = pagerHtml;

    const cardsHtml = slice.map((r, i) => {
      const globalIdx = start + i;
      const isAct = globalIdx === state.activeIndex;
      return `
        <article data-matrix-idx="${globalIdx}" class="matrix-card ${isAct ? 'is-active' : ''}" style="--card-theme:${r.theme};" tabindex="0" role="button">
          ${buildParallaxStageHTML(r, 'matrix', globalIdx)}
          <div class="card-info-plane" style="padding:9px 4px 2px;">
            <div>
              <div class="card-cat-row">
                <span class="font-mono-num truncate" style="font-size:9.5px;font-weight:700;color:var(--ink-3);">${globalIdx + 1} / ${esc(r.category_zh)}</span>
                <span class="font-mono-num card-stars-pill" style="font-size:8.5px;">★ ${fmtCompact(r.stargazers_count)}</span>
              </div>
              <div class="card-name truncate" style="font-size:14.5px;margin-top:5px;" title="${esc(r.full_name)}">${esc(r.name)}</div>
              <div class="card-zh-sub truncate" style="font-size:11px;">${esc(r.zh_title)}</div>
              <p class="card-desc" style="font-size:10px;margin-top:4px;">${esc(r.zh_desc)}</p>
            </div>
            <div class="card-footer-bar">
              <span class="font-mono-num card-host truncate" style="font-size:9px;">${esc(r.display_host)}</span>
              <div class="card-jump-actions">
                <a class="card-gh-btn" href="${esc(r.html_url)}" target="_blank" rel="noopener noreferrer" title="打开 GitHub 仓库" data-stop-card="1">${SVG_GITHUB}</a>
                <span class="card-go-circle" style="width:23px;height:23px;font-size:10px;">↗</span>
              </div>
            </div>
          </div>
        </article>`;
    }).join('');

    const syncCard = `
      <button type="button" id="btnMatrixSync" class="matrix-complete-card">
        <div style="width:52px;height:52px;border-radius:999px;background:#fff;color:#1d1933;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,0.2);margin-bottom:12px;">
          ${SVG_GITHUB}
        </div>
        <div style="font-size:16px;font-weight:800;">GitHub 收藏同步</div>
        <div class="font-mono-num" style="font-size:11px;opacity:.72;margin-top:4px;">@${esc(state.username)} · ${state.repos.length} STARS</div>
        <span style="margin-top:14px;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,0.16);font-size:11px;font-weight:600;">立即拉取最新收藏 ↻</span>
      </button>`;

    grid.innerHTML = cardsHtml + syncCard;
    paintCanvases(grid);
  }

  /* =========================================================================
     9. BOTTOM FILMSTRIP INDEX (5:7 MINI POKER CARDS)
     ========================================================================= */
  function renderFilmstrip() {
    const strip = $('#filmstrip');
    const list = state.filtered;
    const n = list.length;
    if (!n) {
      strip.innerHTML = '';
      $('#filmstripCounter').textContent = '000 / 000';
      return;
    }

    $('#filmstripCounter').textContent = `${pad3(state.activeIndex + 1)} / ${pad3(n)}`;
    $('#footerCountText').textContent = `@${state.username.toUpperCase()} · ${state.repos.length} GITHUB STARS`;

    strip.innerHTML = list.map((r, idx) => {
      const isAct = idx === state.activeIndex;
      const bg = `radial-gradient(circle at 50% 48%, ${hexToRgba(r.theme_light, 0.42)}, #101521 84%), linear-gradient(rgba(203,213,225,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(203,213,225,0.12) 1px, transparent 1px)`;
      return `
        <button type="button" data-thumb-idx="${idx}" class="thumb-card ${isAct ? 'is-active' : ''}" title="${esc(r.name)} — ${esc(r.zh_title)}">
          <div class="thumb-swatch" style="background-image:${bg}; background-size:100% 100%, 8px 8px, 8px 8px;">
            <span class="font-mono-num truncate">${esc(r.short_code)}</span>
          </div>
          <div class="thumb-meta">
            <div class="font-mono-num thumb-idx">${idx + 1}</div>
            <div class="thumb-name truncate">${esc(r.name)}</div>
          </div>
          <div class="thumb-dot" style="background:${isAct ? r.theme_light : 'var(--thumb-dot-idle)'};"></div>
        </button>`;
    }).join('');

    const activeBtn = strip.querySelector(`[data-thumb-idx="${state.activeIndex}"]`);
    if (activeBtn) {
      const targetLeft = activeBtn.offsetLeft - (strip.clientWidth - activeBtn.offsetWidth) / 2;
      strip.scrollTo({ left: Math.max(0, targetLeft), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  }

  function renderViewSwitcher() {
    const empty = state.filtered.length === 0;
    document.querySelectorAll('.view-switcher [data-view]').forEach((btn) => {
      const act = btn.dataset.view === state.view;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-selected', act ? 'true' : 'false');
    });
    $('#viewEmpty').classList.toggle('hidden', !empty);
    $('#viewCarousel').classList.toggle('hidden', empty || state.view !== 'carousel');
    $('#viewOrbit').classList.toggle('hidden', empty || state.view !== 'orbit');
    $('#viewMatrix').classList.toggle('hidden', empty || state.view !== 'matrix');
  }

  function renderControlsState() {
    $('#btnTiltMode').classList.toggle('is-on', state.tiltMode);
    $('#btnTiltMode').setAttribute('aria-pressed', String(state.tiltMode));
    $('#btnReelMode').classList.toggle('is-on', state.reelMode);
    $('#btnReelMode').setAttribute('aria-pressed', String(state.reelMode));
    $('#btnExplodeMode').classList.toggle('is-on', state.explodeMode);
    $('#btnExplodeMode').setAttribute('aria-pressed', String(state.explodeMode));
    $('#btnHoloMode').classList.toggle('is-on', state.holoMode);
    $('#btnHoloMode').setAttribute('aria-pressed', String(state.holoMode));
    document.body.classList.toggle('no-holo', !state.holoMode);
  }

  function renderAll(animateCaption = false) {
    renderHeaderFilterPopover();
    renderViewSwitcher();
    renderControlsState();
    if (!state.filtered.length) {
      renderFilmstrip();
      return;
    }
    if (state.view === 'carousel') {
      renderCarouselCards();
      updateCaption(animateCaption);
    } else if (state.view === 'orbit') {
      renderOrbit();
    } else if (state.view === 'matrix') {
      renderMatrix();
    }
    renderFilmstrip();
  }

  function selectIndex(nextIdx, opts = {}) {
    const total = state.filtered.length;
    if (!total) return;
    const prevIdx = state.activeIndex;
    const targetIdx = ((nextIdx % total) + total) % total;
    if (targetIdx !== prevIdx && state.view === 'carousel' && !opts.silent) {
      let diff = targetIdx - prevIdx;
      if (diff > total / 2) diff -= total;
      if (diff < -total / 2) diff += total;
      playCardSwitchSound(diff >= 0 ? 1 : -1, Boolean(opts.isAuto));
    }
    state.activeIndex = targetIdx;
    const targetOrbitPage = Math.floor(targetIdx / ORBIT_PAGE_SIZE);
    state.orbitPage = targetOrbitPage;
    const orbitStart = targetOrbitPage * ORBIT_PAGE_SIZE;
    const orbitSliceLen = Math.max(1, Math.min(ORBIT_PAGE_SIZE, total - orbitStart));
    state.orbitAngle = -((targetIdx - orbitStart) / orbitSliceLen) * Math.PI * 2;
    state.matrixPage = Math.floor(targetIdx / MATRIX_PAGE_SIZE);
    clockElapsed = 0;
    renderAll(true);
  }

  /* =========================================================================
     10. UNIFIED 60FPS CLOCK + ORBIT + 3D PARALLAX SPRING LOOP
     ========================================================================= */
  let clockElapsed = 0;
  let lastFrameTs = 0;

  function updateClockUi() {
    const pct = Math.min(1, Math.max(0, clockElapsed / state.autoIntervalMs));
    $('#clockRingFg').style.strokeDashoffset = (CLOCK_RING_CIRC * (1 - pct)).toFixed(2);
    $('#btnClockToggle').setAttribute('aria-pressed', state.autoPlay ? 'true' : 'false');
    $('#clockIcon').textContent = state.autoPlay ? '❚❚' : '▶';
    $('#clockLabel').textContent = state.autoPlay
      ? (state.explodeMode ? '拆层暂停' : (state.clockHoverPaused ? '悬停暂停' : '时钟轮播'))
      : '已暂停';
  }

  function updateOrbitClockUi() {
    const norm = ((state.orbitAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const pct = norm / (Math.PI * 2);
    $('#orbitRingFg').style.strokeDashoffset = (CLOCK_RING_CIRC * (1 - pct)).toFixed(2);
    $('#btnOrbitToggle').setAttribute('aria-pressed', state.orbitAutoPlay ? 'true' : 'false');
    $('#orbitIcon').textContent = state.orbitAutoPlay ? '❚❚' : '▶';
    $('#orbitLabel').textContent = state.orbitAutoPlay
      ? (state.orbitHoverPaused ? '悬停暂停' : '轨道公转')
      : '已暂停';
  }

  function animationLoop(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(80, ts - lastFrameTs);
    lastFrameTs = ts;

    // 1. Carousel Auto-Clock & 3D Tilt Spring + Active Canvas live animation
    if (state.view === 'carousel' && state.filtered.length > 0) {
      if (state.autoPlay && !state.clockHoverPaused && !state.explodeMode && !state.popoverOpen && state.filtered.length > 1) {
        clockElapsed += dt;
        if (clockElapsed >= state.autoIntervalMs) {
          clockElapsed = 0;
          selectIndex(state.activeIndex + 1, { isAuto: true });
        }
      }
      updateClockUi();

      const activeNode = carouselNodeMap.get(state.activeIndex);
      if (activeNode) {
        if (state.reelMode && !heroTilt.active) {
          heroTilt.reelPhase += dt * 0.0014;
          heroTilt.tx = Math.sin(heroTilt.reelPhase) * 0.72;
          heroTilt.ty = Math.cos(heroTilt.reelPhase * 0.75) * 0.45;
        }
        heroTilt.cx += (heroTilt.tx - heroTilt.cx) * 0.14;
        heroTilt.cy += (heroTilt.ty - heroTilt.cy) * 0.14;
        applyCard3DPose(activeNode, heroTilt.cx, heroTilt.cy, state.explodeMode, 14, 16);

        // Animate the active center card's generative canvas smoothly!
        const activeCanvas = activeNode.querySelector('.px-art-canvas');
        const repo = state.filtered[state.activeIndex];
        if (activeCanvas && repo && window.SkillVisuals && !prefersReducedMotion) {
          window.SkillVisuals.renderVisual(
            activeCanvas,
            repo.visual,
            ts * 0.001,
            { motion: 0.68, color: 0.5, intensity: 0.85 },
            repo.theme_light
          );
        }
      }
    }

    // 2. Orbit Revolution
    if (state.view === 'orbit' && orbitCardNodes.length > 0) {
      if (state.orbitAutoPlay && !state.orbitHoverPaused && !state.popoverOpen) {
        state.orbitAngle += dt * 0.00024;
        updateOrbitPositions();
      }
      updateOrbitClockUi();
    }

    requestAnimationFrame(animationLoop);
  }

  /* =========================================================================
     11. INTERACTIVE EVENTS (DRAG, WHEEL, TILT, POPOVER, KEYS)
     ========================================================================= */
  function bindEvents() {
    // Brand home resets all filters
    $('#brandHome').addEventListener('click', () => {
      state.primary = 'ALL';
      state.sub = 'ALL';
      state.search = '';
      $('#searchInput').value = '';
      state.view = 'carousel';
      setPopoverOpen(false);
      applyFilters(true);
      renderAll(true);
    });

    $('#btnResetFilters').addEventListener('click', () => $('#brandHome').click());

    // Header View Switcher (卡片 | 全景 | 图鉴)
    document.querySelectorAll('.view-switcher [data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextView = btn.dataset.view;
        if (nextView === state.view) return;
        state.view = nextView;
        setPopoverOpen(false);
        renderAll(false);
      });
    });

    // Theme & Sound & Sync
    $('#btnThemeToggle').addEventListener('click', () => {
      const order = ['light', 'dark', 'system'];
      const next = order[(order.indexOf(themePref) + 1) % order.length];
      applyTheme(next);
      showToast(next === 'dark' ? '已切换至深色主题' : next === 'light' ? '已切换至浅色主题' : '主题已跟随系统');
    });

    $('#btnSoundToggle').addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      try { localStorage.setItem(SOUND_KEY, soundEnabled ? '1' : '0'); } catch (_) {}
      updateSoundBtn();
      if (soundEnabled) playCardSwitchSound(1, false);
      showToast(soundEnabled ? '翻页音效：已开启' : '翻页音效：已静音');
    });

    $('#btnSyncGithub').addEventListener('click', () => syncFromGithub(false));

    // Search & Two-Level Category Filter Combobox
    $('#btnFilterTrigger').addEventListener('click', (e) => {
      e.stopPropagation();
      setPopoverOpen(!state.popoverOpen);
    });

    const searchInput = $('#searchInput');
    searchInput.addEventListener('focus', () => setPopoverOpen(true));
    searchInput.addEventListener('input', () => {
      state.search = searchInput.value;
      applyFilters(true);
      renderAll(false);
      setPopoverOpen(true);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && state.filtered.length > 0) {
        e.preventDefault();
        openSkillSite(state.filtered[0]);
      } else if (e.key === 'Escape') {
        setPopoverOpen(false);
        searchInput.blur();
      }
    });

    $('#btnClearSearch').addEventListener('click', () => {
      state.primary = 'ALL';
      state.sub = 'ALL';
      state.search = '';
      searchInput.value = '';
      applyFilters(true);
      renderAll(true);
    });

    $('#btnPopoverReset').addEventListener('click', () => $('#btnClearSearch').click());
    $('#btnPopoverDone').addEventListener('click', () => setPopoverOpen(false));

    // Popover delegation (Level 1, Level 2, Quick Match)
    $('#filterPopover').addEventListener('click', (e) => {
      const pBtn = e.target.closest('[data-p]');
      if (pBtn) {
        state.primary = pBtn.dataset.p;
        state.sub = 'ALL';
        applyFilters(true);
        renderAll(true);
        return;
      }
      const sBtn = e.target.closest('[data-s]');
      if (sBtn) {
        state.sub = sBtn.dataset.s;
        applyFilters(true);
        renderAll(true);
        return;
      }
      const qBtn = e.target.closest('[data-quick-idx]');
      if (qBtn) {
        const idx = Number(qBtn.dataset.quickIdx);
        const repo = state.filtered[idx];
        if (repo) {
          selectIndex(idx);
          setPopoverOpen(false);
          openSkillSite(repo);
        }
      }
    });

    document.addEventListener('click', (e) => {
      if (state.popoverOpen && !e.target.closest('#searchComboWrap')) {
        setPopoverOpen(false);
      }
    });

    // Carousel 3D Controls
    $('#btnTiltMode').addEventListener('click', () => {
      state.tiltMode = !state.tiltMode;
      if (!state.tiltMode) { heroTilt.tx = 0; heroTilt.ty = 0; }
      renderControlsState();
    });
    $('#btnReelMode').addEventListener('click', () => {
      state.reelMode = !state.reelMode;
      if (!state.reelMode) { heroTilt.tx = 0; heroTilt.ty = 0; }
      renderControlsState();
    });
    $('#btnExplodeMode').addEventListener('click', () => {
      state.explodeMode = !state.explodeMode;
      renderControlsState();
      applyCarouselTransforms(0, false);
    });
    $('#btnHoloMode').addEventListener('click', () => {
      state.holoMode = !state.holoMode;
      renderControlsState();
    });
    $('#btnClockToggle').addEventListener('click', () => {
      state.autoPlay = !state.autoPlay;
      updateClockUi();
    });
    $('#btnJumpCurrent').addEventListener('click', () => {
      openSkillSite(state.filtered[state.activeIndex]);
    });

    // Carousel Drag, Click & 3D Hover Tilt
    const stage = $('#carouselStage');
    let dragActive = false;
    let dragMoved = false;
    let dragStartX = 0;
    let dragProgress = 0;

    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-stop-card]')) return;
      dragActive = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragProgress = 0;
      stage.classList.add('is-dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (dragActive) {
        const dx = e.clientX - dragStartX;
        if (Math.abs(dx) > 7) dragMoved = true;
        if (dragMoved) {
          dragProgress = Math.max(-1.4, Math.min(1.4, dx / Math.max(180, getCardWidth())));
          applyCarouselTransforms(dragProgress, true);
        }
        return;
      }

      if (state.view === 'carousel' && state.tiltMode) {
        const activeNode = carouselNodeMap.get(state.activeIndex);
        if (!activeNode) return;
        const rect = activeNode.getBoundingClientRect();
        const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
        if (inside) {
          heroTilt.active = true;
          activeNode.classList.add('px-is-live');
          heroTilt.tx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
          heroTilt.ty = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
        } else if (heroTilt.active) {
          heroTilt.active = false;
          activeNode.classList.remove('px-is-live');
          if (!state.reelMode) { heroTilt.tx = 0; heroTilt.ty = 0; }
        }
      }
    });

    window.addEventListener('pointerup', () => {
      if (!dragActive) return;
      dragActive = false;
      stage.classList.remove('is-dragging');
      if (dragMoved) {
        if (dragProgress < -0.22) selectIndex(state.activeIndex + 1);
        else if (dragProgress > 0.22) selectIndex(state.activeIndex - 1);
        else applyCarouselTransforms(0, false);
      }
    });

    stage.addEventListener('mouseenter', () => { state.clockHoverPaused = true; });
    stage.addEventListener('mouseleave', () => {
      state.clockHoverPaused = false;
      heroTilt.active = false;
      if (!state.reelMode) { heroTilt.tx = 0; heroTilt.ty = 0; }
    });

    stage.addEventListener('click', (e) => {
      if (dragMoved) { dragMoved = false; return; }
      if (e.target.closest('[data-stop-card]')) return;
      const card = e.target.closest('.hero-card');
      if (!card) return;
      const idx = Number(card.dataset.idx);
      if (idx === state.activeIndex) {
        openSkillSite(state.filtered[idx]);
      } else {
        selectIndex(idx);
      }
    });

    let wheelLock = 0;
    stage.addEventListener('wheel', (e) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 12) return;
      const now = Date.now();
      if (now - wheelLock < 260) return;
      wheelLock = now;
      e.preventDefault();
      selectIndex(state.activeIndex + (delta > 0 ? 1 : -1));
    }, { passive: false });

    // Orbit Interactions
    const orbitStage = $('#orbitStage');
    orbitStage.addEventListener('pointerover', (e) => {
      const card = e.target.closest('.orbit-card');
      if (card) {
        orbitHoveredIdx = Number(card.dataset.orbitIdx);
        state.orbitHoverPaused = true;
        updateOrbitPositions();
        const r = state.filtered[orbitHoveredIdx];
        const codeEl = $('#orbitCoreCode');
        if (r && codeEl) { codeEl.textContent = r.short_code; codeEl.style.color = r.theme_light; }
      }
    });
    orbitStage.addEventListener('pointerout', (e) => {
      if (!e.relatedTarget || !orbitStage.contains(e.relatedTarget)) {
        orbitHoveredIdx = -1;
        state.orbitHoverPaused = false;
        updateOrbitPositions();
      }
    });
    orbitStage.addEventListener('click', (e) => {
      const card = e.target.closest('.orbit-card');
      if (!card) return;
      const idx = Number(card.dataset.orbitIdx);
      state.activeIndex = idx;
      renderFilmstrip();
      openSkillSite(state.filtered[idx]);
    });

    $('#btnOrbitPrevPage').addEventListener('click', () => {
      const totalPages = Math.max(1, Math.ceil(state.filtered.length / ORBIT_PAGE_SIZE));
      state.orbitPage = (state.orbitPage - 1 + totalPages) % totalPages;
      renderOrbit();
    });
    $('#btnOrbitNextPage').addEventListener('click', () => {
      const totalPages = Math.max(1, Math.ceil(state.filtered.length / ORBIT_PAGE_SIZE));
      state.orbitPage = (state.orbitPage + 1) % totalPages;
      renderOrbit();
    });
    $('#btnOrbitToggle').addEventListener('click', () => {
      state.orbitAutoPlay = !state.orbitAutoPlay;
      updateOrbitClockUi();
    });

    // Matrix Interactions + Live Hover 3D Tilt
    const matrixGrid = $('#matrixGrid');
    matrixGrid.addEventListener('click', (e) => {
      if (e.target.closest('#btnMatrixSync')) { syncFromGithub(false); return; }
      if (e.target.closest('[data-stop-card]')) return;
      const card = e.target.closest('.matrix-card');
      if (!card) return;
      const idx = Number(card.dataset.matrixIdx);
      state.activeIndex = idx;
      renderFilmstrip();
      openSkillSite(state.filtered[idx]);
    });

    matrixGrid.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.matrix-card');
      if (!card || prefersReducedMotion) return;
      const rect = card.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
      card.classList.add('px-is-tilting');
      card.style.transform = `translateY(-4px) rotateX(${(-ny * 9).toFixed(2)}deg) rotateY(${(nx * 10).toFixed(2)}deg)`;
      const st = card.querySelector('.px-stage');
      if (st) {
        st.style.setProperty('--px-x', nx.toFixed(3));
        st.style.setProperty('--px-y', ny.toFixed(3));
        st.style.setProperty('--px-gx', `${(50 + nx * 38).toFixed(1)}%`);
        st.style.setProperty('--px-gy', `${(50 + ny * 38).toFixed(1)}%`);
      }
    });

    matrixGrid.addEventListener('pointerout', (e) => {
      const card = e.target.closest('.matrix-card');
      if (card && (!e.relatedTarget || !card.contains(e.relatedTarget))) {
        card.classList.remove('px-is-tilting');
        card.style.transform = '';
      }
    });

    const handleMatrixPager = (e) => {
      const btn = e.target.closest('[data-mp]');
      if (!btn) return;
      const totalPages = Math.max(1, Math.ceil(state.filtered.length / MATRIX_PAGE_SIZE));
      if (btn.dataset.mp === 'prev' && state.matrixPage > 0) state.matrixPage--;
      else if (btn.dataset.mp === 'next' && state.matrixPage < totalPages - 1) state.matrixPage++;
      renderMatrix();
    };
    $('#matrixPagerTop').addEventListener('click', handleMatrixPager);
    $('#matrixPagerBottom').addEventListener('click', handleMatrixPager);

    // Bottom Filmstrip Index clicks
    $('#filmstrip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-thumb-idx]');
      if (!btn) return;
      const idx = Number(btn.dataset.thumbIdx);
      if (idx === state.activeIndex && state.view !== 'carousel') {
        openSkillSite(state.filtered[idx]);
      } else {
        selectIndex(idx);
      }
    });

    $('#btnFilmFirst').addEventListener('click', () => selectIndex(0));
    $('#btnFilmLast').addEventListener('click', () => selectIndex(state.filtered.length - 1));

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      const inInput = document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
        return;
      }
      if (inInput) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        selectIndex(state.activeIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        selectIndex(state.activeIndex - 1);
      } else if (e.key.toLowerCase() === 'e') {
        state.explodeMode = !state.explodeMode;
        renderControlsState();
        applyCarouselTransforms(0, false);
      } else if (e.key === 'Enter' || e.key.toLowerCase() === 'o') {
        openSkillSite(state.filtered[state.activeIndex]);
      } else if (e.key === '1') {
        state.view = 'carousel'; renderAll(false);
      } else if (e.key === '2') {
        state.view = 'orbit'; renderAll(false);
      } else if (e.key === '3') {
        state.view = 'matrix'; renderAll(false);
      }
    });

    window.addEventListener('resize', () => {
      if (state.view === 'carousel') applyCarouselTransforms(0, false);
      if (state.view === 'orbit') { updateOrbitGeometry(); updateOrbitPositions(); }
    });
  }

  /* =========================================================================
     12. BOOTSTRAP
     ========================================================================= */
  async function init() {
    applyTheme(themePref);
    updateSoundBtn();
    bindEvents();

    if (window.__INITIAL_STARS__ && Array.isArray(window.__INITIAL_STARS__.repos)) {
      state.username = window.__INITIAL_STARS__.username || GITHUB_USERNAME;
      state.repos = window.__INITIAL_STARS__.repos;
    } else {
      try {
        const res = await fetch('./data/stars.json');
        if (res.ok) {
          const data = await res.json();
          state.username = data.username || GITHUB_USERNAME;
          state.repos = data.repos || [];
        }
      } catch (_) {}
    }

    try {
      const cached = JSON.parse(localStorage.getItem('antuotuo_skill_cache_v2') || 'null');
      if (cached && Array.isArray(cached.repos) && cached.repos.length && Date.now() - cached.ts < 15 * 60 * 1000) {
        state.repos = cached.repos;
      }
    } catch (_) {}

    applyFilters(true);
    renderAll(false);
    checkUrlAutoRedirect();
    requestAnimationFrame(animationLoop);

    if (navigator.onLine) {
      setTimeout(() => syncFromGithub(true), 1600);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
