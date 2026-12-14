(function () {
  'use strict';

  const GITHUB_USERNAME = 'antuotuo4000';
  const CATEGORIES = ['Everything', 'UI Skills', '3D & Sim', 'Design Sys', 'Diagram', 'Video', 'Agents'];
  const CATEGORY_SUBTITLES = {
    Everything: '22 curated GitHub stars & skills.',
    'UI Skills': 'Craft interfaces with real taste.',
    '3D & Sim': 'Give it dimension & live physics.',
    'Design Sys': 'Scalable systems & UI galaxies.',
    Diagram: 'Editorial charts without the slop.',
    Video: 'Write it, render it, ship it.',
    Agents: 'Autonomous teams & live signals.',
  };

  const state = {
    username: GITHUB_USERNAME,
    repos: [],
    filtered: [],
    category: 'Everything',
    query: '',
    view: 'grid', // 'grid' | 'stack' | 'studio'
    prevView: 'grid',
    stackIndex: 0,
    selectedRepo: null,
    directJump: false,
    playing: true,
    sliders: {
      motion: 0.72,
      color: 0.5,
      intensity: 0.82,
    },
    syncedAt: null,
    rafId: null,
    startTime: performance.now(),
    hoverCardId: null,
    redirectTimer: null,
  };

  // DOM helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function pad3(n) {
    return String(n).padStart(3, '0');
  }

  function formatCompact(num) {
    if (!num && num !== 0) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(num);
  }

  function formatDateShort(iso) {
    if (!iso) return '2026-12';
    return iso.slice(0, 10);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const el = $('#studioToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('visible'), 2300);
  }

  function openSkillDestination(repo, preferGithub = false) {
    if (!repo) return;
    const url = preferGithub ? repo.html_url : repo.primary_url || repo.html_url;
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast(`已跳转至 ${repo.name} · ${url.replace(/^https?:\/\//, '').replace(/\/$/, '')}`);
  }

  function triggerAutoRedirect(repo, delayMs = 1500, sameTab = false) {
    if (!repo) return;
    const overlay = $('#redirectOverlay');
    const url = repo.primary_url || repo.html_url;
    $('#redirectBadge').textContent = `AUTO JUMP · #${pad2(repo.index)} ${repo.category.toUpperCase()}`;
    $('#redirectTitle').textContent = repo.name;
    $('#redirectUrl').textContent = url;
    const bar = $('#redirectProgressBar');
    bar.style.width = '0%';
    overlay.classList.add('visible');

    const start = performance.now();
    clearInterval(state.redirectTimer);

    const goNow = () => {
      clearInterval(state.redirectTimer);
      overlay.classList.remove('visible');
      if (sameTab) {
        window.location.href = url;
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
        showToast(`已自动打开 ${repo.name}`);
      }
    };

    const cancel = () => {
      clearInterval(state.redirectTimer);
      overlay.classList.remove('visible');
      // Clear ?go / #go from URL without reloading
      if (window.location.search.includes('go=') || window.location.hash.startsWith('#go/')) {
        history.replaceState(null, '', window.location.pathname);
      }
    };

    $('#redirectNowBtn').onclick = goNow;
    $('#redirectCancelBtn').onclick = cancel;

    state.redirectTimer = setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / delayMs) * 100);
      bar.style.width = `${pct}%`;
      if (elapsed >= delayMs) {
        goNow();
      }
    }, 30);
  }

  function inferCategoryFromRaw(raw) {
    const hay = `${raw.full_name} ${raw.description || ''} ${(raw.topics || []).join(' ')}`.toLowerCase();
    if (/video|remotion|motion|shot|film|promo|demo/.test(hay)) return 'Video';
    if (/diagram|chart|mermaid|svg|graph|statechart/.test(hay)) return 'Diagram';
    if (/three|3d|blender|cad|rust.*model|physics|factory|simulat/.test(hay)) return '3D & Sim';
    if (/skill|slop|taste|hig|ui-ux|figma/.test(hay)) return 'UI Skills';
    if (/agent|monitor|intelligence|mcp|lobe/.test(hay)) return 'Agents';
    return 'Design Sys';
  }

  function normalizeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }

  function mergeLiveGithubRepos(rawList, existingRepos) {
    const existingByFullName = new Map(existingRepos.map((r) => [r.full_name.toLowerCase(), r]));
    const fallbackVisuals = ['tokens', 'fiber3d', 'editorial', 'prism', 'galaxy', 'neural', 'astryx', 'taste'];

    return rawList.map((raw, idx) => {
      const prev = existingByFullName.get((raw.full_name || '').toLowerCase());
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
          open_issues_count: raw.open_issues_count ?? prev.open_issues_count,
          updated_at: raw.updated_at || prev.updated_at,
          pushed_at: raw.pushed_at || prev.pushed_at,
          topics: Array.isArray(raw.topics) && raw.topics.length ? raw.topics : prev.topics,
        };
      }

      const category = inferCategoryFromRaw(raw);
      return {
        id: raw.id || idx + 1,
        index: idx + 1,
        name: raw.name,
        full_name: raw.full_name,
        owner: raw.owner?.login || raw.owner || 'github',
        owner_avatar: raw.owner?.avatar_url || '',
        html_url: htmlUrl,
        homepage,
        primary_url: primaryUrl,
        display_host: displayHost,
        description: raw.description || 'GitHub starred repository & developer skill.',
        zh_title: raw.name,
        zh_desc: raw.description || '来自 GitHub 收藏的前沿 Skill / 开发资源。',
        headline: ['Explore it.', 'Inspect it.', 'Open live.'],
        category,
        visual: fallbackVisuals[idx % fallbackVisuals.length],
        accent: '#3b6cf6',
        badge: (raw.language || 'SKILL').toUpperCase(),
        command: `git clone ${htmlUrl}.git`,
        language: raw.language || 'Markdown',
        stargazers_count: raw.stargazers_count || 0,
        forks_count: raw.forks_count || 0,
        open_issues_count: raw.open_issues_count || 0,
        license: raw.license?.spdx_id || 'OSS',
        topics: Array.isArray(raw.topics) ? raw.topics : [],
        updated_at: raw.updated_at || new Date().toISOString(),
        pushed_at: raw.pushed_at || raw.updated_at || new Date().toISOString(),
      };
    });
  }

  async function syncFromGithub(silent = false) {
    const syncBtn = $('#syncGithubBtn');
    syncBtn?.classList.add('syncing');
    if (!silent) showToast(`正在从 GitHub 同步 @${state.username} 的最新收藏...`);

    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(state.username)}/starred?per_page=100`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const liveList = await res.json();
      if (Array.isArray(liveList) && liveList.length > 0) {
        state.repos = mergeLiveGithubRepos(liveList, state.repos);
        state.syncedAt = new Date().toISOString();
        try {
          localStorage.setItem(
            'skill_studio_cache_v1',
            JSON.stringify({ ts: Date.now(), repos: state.repos })
          );
        } catch (_) {}
        applyFilters();
        renderAll();
        if (!silent) showToast(`同步成功：共加载 ${state.repos.length} 个 GitHub 收藏项目`);
      }
    } catch (err) {
      if (!silent) {
        showToast(`使用本地快照数据（GitHub API 暂不可用：${err.message}）`);
      }
    } finally {
      syncBtn?.classList.remove('syncing');
    }
  }

  function applyFilters() {
    const q = state.query.trim().toLowerCase();
    state.filtered = state.repos.filter((repo) => {
      if (state.category !== 'Everything' && repo.category !== state.category) {
        return false;
      }
      if (!q) return true;
      const hay = [
        repo.name,
        repo.full_name,
        repo.owner,
        repo.zh_title,
        repo.zh_desc,
        repo.description,
        repo.category,
        repo.language,
        ...(repo.topics || []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    if (state.stackIndex >= state.filtered.length) {
      state.stackIndex = Math.max(0, state.filtered.length - 1);
    }
  }

  function updateTopMeta() {
    const total = state.repos.length;
    $('#metaRange').textContent = `001–${pad3(total)}`;
    $('#stackCountBadge').textContent = String(total);
    $('#syncBadgeLabel').textContent = `LIVE · ${total}`;
    $('#heroTotalEyebrow').textContent = `${total} REPOS`;
    $('#stackToggleBtn').classList.toggle('is-stack', state.view === 'stack');
    $('#directJumpBtn').classList.toggle('active', state.directJump);
  }

  function renderDock() {
    const dock = $('#bottomDock');
    const tabsHtml = CATEGORIES.map((cat) => {
      const active = state.category === cat ? 'active' : '';
      return `<button class="dock-tab ${active}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
    }).join('');

    let currentNum = state.filtered.length;
    if (state.view === 'studio' && state.selectedRepo) {
      currentNum = state.selectedRepo.index;
    } else if (state.view === 'stack' && state.filtered[state.stackIndex]) {
      currentNum = state.filtered[state.stackIndex].index;
    }

    dock.innerHTML = `
      ${tabsHtml}
      <div class="dock-counter" title="当前序号 / 总收藏数">
        <span class="dock-counter-dot"></span>
        <span>${pad2(currentNum)}</span>
        <span class="dock-counter-total">/ ${pad2(state.repos.length)}</span>
      </div>
    `;

    dock.querySelectorAll('.dock-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.category = btn.dataset.cat;
        state.stackIndex = 0;
        applyFilters();
        if (state.view === 'studio') {
          if (state.filtered.length > 0) {
            state.selectedRepo = state.filtered[0];
          } else {
            state.view = 'grid';
          }
        }
        renderAll();
      });
    });
  }

  /* ==================== VIEW 1: GRID OVERVIEW ==================== */
  function renderGridView() {
    const grid = $('#skillsGrid');
    const summary = $('#gridSummaryPill');
    const list = state.filtered;

    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">没有找到匹配的 Skill，试试清空搜索词或切换分类。</div>`;
    } else {
      grid.innerHTML = list
        .map((repo) => {
          const hasSite = Boolean(repo.homepage);
          const waveHeights = [5, 10, 7, 11, 6];
          return `
            <article class="skill-card" data-id="${repo.id}" tabindex="0" role="button" aria-label="${escapeHtml(repo.name)}">
              <div class="card-thumb-wrap">
                <canvas class="card-thumb-canvas" data-visual="${escapeHtml(repo.visual)}" data-accent="${escapeHtml(repo.accent)}" data-id="${repo.id}"></canvas>
                <span class="card-site-pill">${hasSite ? 'WEB ↗' : 'GH'}</span>
                <span class="card-owner-dot" title="@${escapeHtml(repo.owner)}">
                  ${repo.owner_avatar ? `<img src="${escapeHtml(repo.owner_avatar)}" alt="${escapeHtml(repo.owner)}" loading="lazy" />` : escapeHtml(repo.owner.slice(0, 1).toUpperCase())}
                </span>
                <a class="card-quick-jump" href="${escapeHtml(repo.primary_url)}" target="_blank" rel="noopener noreferrer" data-jump-id="${repo.id}" title="直接跳转至 ${escapeHtml(repo.display_host)}">
                  Open ↗
                </a>
              </div>
              <div class="card-body">
                <h3 class="card-title" title="${escapeHtml(repo.full_name)}">${escapeHtml(repo.name)}</h3>
                <div class="card-meta-row">
                  <span class="card-index-cat">${pad2(repo.index)} · ${escapeHtml(repo.category)}</span>
                  <span class="card-wave" aria-hidden="true">
                    ${waveHeights.map((h) => `<span style="height:${h}px"></span>`).join('')}
                  </span>
                </div>
              </div>
            </article>
          `;
        })
        .join('');
    }

    const totalStars = state.repos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
    summary.innerHTML = `
      <span>${state.repos.length} starred</span>
      <span class="summary-arrow">→</span>
      <span>6 categories</span>
      <span class="summary-arrow">→</span>
      <span>@${escapeHtml(state.username)}</span>
      <span class="summary-mono">★ ${formatCompact(totalStars)}</span>
    `;

    // Bind card events & paint crisp initial frames
    grid.querySelectorAll('.skill-card').forEach((card) => {
      const id = Number(card.dataset.id);
      const repo = state.repos.find((r) => r.id === id);
      const canvas = card.querySelector('.card-thumb-canvas');
      if (canvas && repo && window.SkillVisuals) {
        window.SkillVisuals.renderVisual(canvas, repo.visual, repo.index * 0.75, state.sliders, repo.accent);
      }

      card.addEventListener('mouseenter', () => {
        state.hoverCardId = id;
      });
      card.addEventListener('mouseleave', () => {
        if (state.hoverCardId === id) state.hoverCardId = null;
      });

      card.addEventListener('click', (e) => {
        if (e.target.closest('.card-quick-jump')) {
          e.stopPropagation();
          return;
        }
        if (state.directJump || e.metaKey || e.ctrlKey) {
          openSkillDestination(repo);
        } else {
          openStudioView(repo);
        }
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (state.directJump) openSkillDestination(repo);
          else openStudioView(repo);
        }
      });
    });
  }

  /* ==================== VIEW 2: 3D FANNED STACK VIEW ==================== */
  function renderStackView() {
    const list = state.filtered;
    $('#stackEyebrowCat').textContent = state.category;
    $('#stackEyebrowSub').textContent = CATEGORY_SUBTITLES[state.category] || 'Curated GitHub collection.';

    const deck = $('#stackDeckViewport');
    const detailCard = $('#stackDetailCard');

    if (list.length === 0) {
      deck.innerHTML = `<div class="empty-state">当前筛选条件下没有可展示的 Skill。</div>`;
      detailCard.style.display = 'none';
      return;
    }

    detailCard.style.display = 'flex';
    const activeIdx = Math.min(state.stackIndex, list.length - 1);
    const activeRepo = list[activeIdx];

    // Show up to 7 cards in the fanned stack starting from activeIdx
    const visibleCount = Math.min(7, list.length);
    const cardsHtml = [];
    const isCompact = window.innerWidth < 760;
    const spreadStep = isCompact ? 34 : 74;
    for (let offset = 0; offset < visibleCount; offset++) {
      const idx = (activeIdx + offset) % list.length;
      const repo = list[idx];
      const isFront = offset === 0;
      const tx = offset * spreadStep;
      const ty = -50 + offset * 1.4;
      const scale = 1 - offset * 0.044;
      const rotY = isFront ? -2 : -10 - offset * 1.1;
      const zIndex = 20 - offset;
      const opacity = Math.max(0.45, 1 - offset * 0.1);

      cardsHtml.push(`
        <div class="stack-card ${isFront ? 'is-active' : ''}"
             data-stack-idx="${idx}"
             style="transform: translate3d(${tx}px, ${ty}%, ${-offset * 28}px) scale(${scale}) rotateY(${rotY}deg); z-index: ${zIndex}; opacity: ${opacity};">
          <div class="stack-card-art">
            <canvas class="stack-card-canvas" data-visual="${escapeHtml(repo.visual)}" data-accent="${escapeHtml(repo.accent)}" data-front="${isFront ? '1' : '0'}" data-repo-idx="${repo.index}"></canvas>
            ${
              isFront
                ? `<button class="stack-preview-pill" data-preview-id="${repo.id}" type="button">▶ PREVIEW</button>`
                : ''
            }
          </div>
          <div class="stack-card-info">
            <div class="stack-card-title">${escapeHtml(repo.name)}</div>
            <div class="stack-card-slug">${escapeHtml(repo.full_name)}</div>
          </div>
          <div class="stack-card-footer">
            <span>${pad2(repo.index)}</span>
            <span class="stack-owner-pill">@${escapeHtml(repo.owner.toUpperCase())}</span>
            <span>${escapeHtml(repo.category.toUpperCase())}</span>
          </div>
        </div>
      `);
    }

    deck.innerHTML = cardsHtml.join('');

    // Paint canvases on fanned stack cards
    deck.querySelectorAll('.stack-card-canvas').forEach((canvas) => {
      const vis = canvas.dataset.visual;
      const acc = canvas.dataset.accent;
      const seed = Number(canvas.dataset.repoIdx || 1) * 0.8;
      window.SkillVisuals?.renderVisual(canvas, vis, seed, state.sliders, acc);
    });

    // Bind stack card click
    deck.querySelectorAll('.stack-card').forEach((cardEl) => {
      cardEl.addEventListener('click', (e) => {
        if (e.target.closest('.stack-preview-pill')) {
          e.stopPropagation();
          openStudioView(activeRepo);
          return;
        }
        const targetIdx = Number(cardEl.dataset.stackIdx);
        if (targetIdx === state.stackIndex) {
          if (state.directJump) openSkillDestination(list[targetIdx]);
          else openStudioView(list[targetIdx]);
        } else {
          state.stackIndex = targetIdx;
          renderStackView();
          renderDock();
        }
      });
    });

    // Render Right Floating Detail Spec Card (exact Screenshot 3 structure)
    detailCard.innerHTML = `
      <div>
        <div class="spec-top-row">
          <span>${pad2(activeRepo.index)} / ${pad3(state.repos.length)}</span>
          <a class="spec-gh-link" href="${escapeHtml(activeRepo.html_url)}" target="_blank" rel="noopener noreferrer">GITHUB ↗</a>
        </div>
        <div class="spec-slug">${escapeHtml(activeRepo.full_name)}</div>
        <h2 class="spec-title">${escapeHtml(activeRepo.name)}</h2>
        <div class="spec-zh-title">${escapeHtml(activeRepo.zh_title)}</div>
        <p class="spec-desc">${escapeHtml(activeRepo.zh_desc)}</p>
      </div>
      <div>
        <a class="spec-url-box" href="${escapeHtml(activeRepo.primary_url)}" target="_blank" rel="noopener noreferrer">
          ${escapeHtml(activeRepo.display_host)} ↗
        </a>
        <div class="spec-bottom-row">
          <span class="spec-stars-badge">★ ${formatCompact(activeRepo.stargazers_count)} · ${escapeHtml(activeRepo.language)}</span>
          <a class="spec-open-btn" href="${escapeHtml(activeRepo.primary_url)}" target="_blank" rel="noopener noreferrer">
            Open ↗
          </a>
        </div>
      </div>
    `;
  }

  /* ==================== VIEW 3: DETAIL STUDIO VIEW ==================== */
  function openStudioView(repo) {
    if (!repo) return;
    if (state.view !== 'studio') {
      state.prevView = state.view;
    }
    state.selectedRepo = repo;
    state.view = 'studio';
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderStudioView() {
    const repo = state.selectedRepo || state.filtered[0] || state.repos[0];
    if (!repo) return;
    state.selectedRepo = repo;

    $('#studioCrumbNum').textContent = `SKILL ${pad2(repo.index)}`;
    $('#studioCrumbName').textContent = repo.name.toUpperCase();
    $('#studioOwnerBadge').innerHTML = `
      ${repo.owner_avatar ? `<img src="${escapeHtml(repo.owner_avatar)}" alt="" />` : ''}
      <span>@${escapeHtml(repo.owner)}</span>
    `;

    // Cinema HUD
    $('#cinemaHudLeft').textContent = `LIVE PREVIEW / ${pad2(repo.index)}`;
    $('#cinemaHudRight').textContent = `@${state.username.toUpperCase()} · ${repo.category.toUpperCase()}`;

    // Timeline tracks (NLE style from Screenshot 1)
    $('#timelineMetaLeft').textContent = `${pad3(repo.index)} / ${pad3(state.repos.length)}  ·  60 FPS`;
    $('#timelineMetaRight').textContent = `${repo.name}.${repo.language === 'Python' ? 'py' : repo.language === 'Rust' ? 'rs' : repo.language === 'HTML' ? 'html' : 'tsx'}`;

    const topics = (repo.topics && repo.topics.length ? repo.topics : [repo.category, repo.language, 'github-star', 'agent-skill']).slice(0, 6);
    $('#timelineLaneTarget').innerHTML = `
      ${
        repo.homepage
          ? `<a class="track-clip blue clickable" href="${escapeHtml(repo.homepage)}" target="_blank" rel="noopener noreferrer">01 Live Site ↗</a>`
          : ''
      }
      <a class="track-clip navy clickable" href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer">${repo.homepage ? '02' : '01'} GitHub Repo ↗</a>
      <span class="track-clip dark">${escapeHtml(repo.license || 'OSS')}</span>
      <span class="track-clip soft">${escapeHtml(repo.language)}</span>
    `;

    $('#timelineLaneTopics').innerHTML = topics
      .map((t, i) => `<span class="track-clip ${i % 2 === 0 ? 'blue' : 'navy'}">${escapeHtml(t)}</span>`)
      .join('');

    $('#timelineLaneMetrics').innerHTML = `
      <span class="track-clip dark">Stars · ${formatCompact(repo.stargazers_count)}</span>
      <span class="track-clip dark">Forks · ${formatCompact(repo.forks_count)}</span>
      <span class="track-clip soft">Issues · ${repo.open_issues_count || 0}</span>
      <span class="track-clip soft">Pushed · ${formatDateShort(repo.pushed_at)}</span>
    `;

    // Right Editorial Headline (3 lines, 3rd line muted gray)
    const lines = repo.headline || ['Write it.', 'Render it.', 'Ship it.'];
    $('#studioHeadline').innerHTML = `
      <div>${escapeHtml(lines[0])}</div>
      <div>${escapeHtml(lines[1])}</div>
      <div class="muted-line">${escapeHtml(lines[2])}</div>
    `;

    $('#studioZhTitle').textContent = repo.zh_title;
    $('#studioMiniTag').textContent = repo.badge || repo.category.toUpperCase();
    $('#studioZhDesc').textContent = repo.zh_desc;
    $('#studioEnDesc').textContent = repo.description;
    $('#studioIndexTag').innerHTML = `<span class="studio-index-bar"></span><span>${pad2(repo.index)} / ${escapeHtml(repo.category)}</span>`;

    // Sliders
    $('#sliderMotion').value = Math.round(state.sliders.motion * 100);
    $('#sliderColor').value = Math.round(state.sliders.color * 100);
    $('#sliderIntensity').value = Math.round(state.sliders.intensity * 100);
    $('#valMotion').textContent = state.sliders.motion.toFixed(2);
    $('#valColor').textContent = state.sliders.color.toFixed(2);
    $('#valIntensity').textContent = state.sliders.intensity.toFixed(2);

    // Direct jump links
    const linksHtml = [];
    if (repo.homepage) {
      linksHtml.push(`
        <a class="studio-url-link" href="${escapeHtml(repo.homepage)}" target="_blank" rel="noopener noreferrer">
          <span class="studio-url-text">${escapeHtml(repo.homepage.replace(/^https?:\/\//, ''))}</span>
          <span>↗</span>
        </a>
      `);
    }
    linksHtml.push(`
      <a class="studio-url-link" href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer">
        <span class="studio-url-text">github.com/${escapeHtml(repo.full_name)}</span>
        <span>↗</span>
      </a>
    `);
    $('#studioLinksList').innerHTML = linksHtml.join('');

    $('#studioOpenPrimaryBtn').href = repo.primary_url;
    $('#studioOpenPrimaryBtn').textContent = repo.homepage ? '立即访问官网 ↗' : '打开 GitHub 仓库 ↗';

    $('#studioAutoJumpBtn').onclick = () => triggerAutoRedirect(repo, 1800, false);
    $('#studioCopyJumpBtn').onclick = () => {
      const jumpUrl = `${window.location.origin}${window.location.pathname}?go=${encodeURIComponent(repo.name)}`;
      navigator.clipboard?.writeText(jumpUrl).then(
        () => showToast(`已复制自动跳转链接：?go=${repo.name}`),
        () => showToast(`直达参数：?go=${repo.name}`)
      );
    };

    // Dark CLI Terminal Card
    const parts = (repo.command || `git clone ${repo.html_url}.git`).split(' ');
    const lead = parts.slice(0, 2).join(' ');
    const rest = parts.slice(2).join(' ');
    $('#cliCommandText').innerHTML = `
      <span class="cli-prompt-chevron">&gt;</span>
      <span class="cli-cmd-accent">${escapeHtml(lead)}</span>
      <span class="cli-cmd-text">${escapeHtml(rest)}</span>
      <span class="cli-cursor"></span>
    `;
    $('#cliTargetName').textContent = `${repo.name.toUpperCase()}`;
    $('#cliCopyBtn').onclick = () => {
      navigator.clipboard?.writeText(repo.command).then(
        () => showToast('已复制命令到剪贴板'),
        () => showToast('复制失败，请手动选中复制')
      );
    };

    // Bottom 4 Bento Metrics
    const starLevel = Math.min(5, Math.max(1, Math.round(Math.log10(Math.max(10, repo.stargazers_count)) - 0.5)));
    const forkRatio = Math.min(100, Math.max(18, Math.round((repo.forks_count / Math.max(1, repo.stargazers_count)) * 500)));
    $('#metricsBento').innerHTML = `
      <div class="metric-tile">
        <span class="metric-label">STARS</span>
        <div class="metric-val-row">
          <span class="metric-val">${formatCompact(repo.stargazers_count)}</span>
          <div class="metric-blocks">
            ${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= starLevel ? 'filled' : ''}"></span>`).join('')}
          </div>
        </div>
      </div>
      <div class="metric-tile">
        <span class="metric-label">FORKS</span>
        <div class="metric-val-row">
          <span class="metric-val">${formatCompact(repo.forks_count)}</span>
          <div class="metric-track"><div class="metric-track-fill" style="width:${forkRatio}%"></div></div>
        </div>
      </div>
      <div class="metric-tile">
        <span class="metric-label">LANGUAGE</span>
        <div class="metric-val-row">
          <span class="metric-val">${escapeHtml(repo.language)}</span>
          <div class="metric-track"><div class="metric-track-fill" style="width:68%"></div></div>
        </div>
      </div>
      <div class="metric-tile">
        <span class="metric-label">UPDATED</span>
        <div class="metric-val-row">
          <span class="metric-val" style="font-size:17px;font-family:var(--font-mono);">${formatDateShort(repo.pushed_at)}</span>
          <div class="metric-blocks">
            <span class="filled" style="height:8px"></span>
            <span class="filled" style="height:14px"></span>
            <span class="filled" style="height:11px"></span>
            <span class="filled" style="height:16px"></span>
          </div>
        </div>
      </div>
    `;
  }

  function renderAll() {
    updateTopMeta();
    $('#viewGrid').classList.toggle('active', state.view === 'grid');
    $('#viewStack').classList.toggle('active', state.view === 'stack');
    $('#viewStudio').classList.toggle('active', state.view === 'studio');

    if (state.view === 'grid') {
      renderGridView();
    } else if (state.view === 'stack') {
      renderStackView();
    } else if (state.view === 'studio') {
      renderStudioView();
    }
    renderDock();
  }

  /* ==================== ANIMATION LOOP ==================== */
  function tick(now) {
    const t = (now - state.startTime) / 1000;

    if (state.view === 'studio' && state.selectedRepo && state.playing) {
      const canvas = $('#cinemaCanvas');
      if (canvas && window.SkillVisuals) {
        window.SkillVisuals.renderVisual(
          canvas,
          state.selectedRepo.visual,
          t,
          state.sliders,
          state.selectedRepo.accent
        );
      }
      const wf = $('#timelineWaveform');
      if (wf && window.SkillVisuals) {
        window.SkillVisuals.renderWaveform(wf, state.selectedRepo.index * 1.7, (t * 0.12) % 1);
      }
      const sec = Math.floor(t % 60);
      const frames = Math.floor((t * 60) % 60);
      const tc = $('#cinemaTimecode');
      if (tc) tc.textContent = `00:${pad2(sec)}:${pad2(frames)}`;
    } else if (state.view === 'stack' && state.filtered[state.stackIndex]) {
      const frontCanvas = document.querySelector('.stack-card.is-active .stack-card-canvas');
      const repo = state.filtered[state.stackIndex];
      if (frontCanvas && repo && window.SkillVisuals) {
        window.SkillVisuals.renderVisual(frontCanvas, repo.visual, t * 0.85, state.sliders, repo.accent);
      }
    } else if (state.view === 'grid' && state.hoverCardId) {
      const hoverCanvas = document.querySelector(`.card-thumb-canvas[data-id="${state.hoverCardId}"]`);
      const repo = state.repos.find((r) => r.id === state.hoverCardId);
      if (hoverCanvas && repo && window.SkillVisuals) {
        window.SkillVisuals.renderVisual(hoverCanvas, repo.visual, t, state.sliders, repo.accent);
      }
    }

    state.rafId = requestAnimationFrame(tick);
  }

  /* ==================== URL AUTO-REDIRECT HANDLER ==================== */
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
        String(r.index) === key ||
        pad2(r.index) === key
    );
    if (match) {
      triggerAutoRedirect(match, 1200, true);
    }
  }

  /* ==================== GLOBAL CONTROLS & SHORTCUTS ==================== */
  function bindEvents() {
    // Toggle Grid <-> 3D Stack View
    $('#stackToggleBtn').addEventListener('click', () => {
      state.view = state.view === 'stack' ? 'grid' : 'stack';
      renderAll();
    });

    $('#gridSummaryPill').addEventListener('click', () => {
      state.view = 'stack';
      renderAll();
    });

    // Direct Jump Mode Toggle
    $('#directJumpBtn').addEventListener('click', () => {
      state.directJump = !state.directJump;
      updateTopMeta();
      showToast(state.directJump ? '已开启直达模式：点击任意卡片直接跳转官网' : '已切换预览模式：点击卡片进入交互工作台');
    });

    // Live GitHub Sync button
    $('#syncGithubBtn').addEventListener('click', () => syncFromGithub(false));

    // Search Input
    const searchInput = $('#searchInput');
    const searchClear = $('#searchClear');
    searchInput.addEventListener('input', () => {
      state.query = searchInput.value;
      searchClear.classList.toggle('visible', state.query.length > 0);
      applyFilters();
      renderAll();
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && state.filtered.length > 0) {
        e.preventDefault();
        openSkillDestination(state.filtered[0]);
      }
    });

    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      state.query = '';
      searchClear.classList.remove('visible');
      applyFilters();
      renderAll();
      searchInput.focus();
    });

    // Quick Launch Arrow Button (Right side of search pill)
    $('#quickLaunchBtn').addEventListener('click', () => {
      if (state.view === 'studio' && state.selectedRepo) {
        openSkillDestination(state.selectedRepo);
      } else if (state.view === 'stack' && state.filtered[state.stackIndex]) {
        openSkillDestination(state.filtered[state.stackIndex]);
      } else if (state.filtered.length > 0) {
        openSkillDestination(state.filtered[0]);
      }
    });

    // Stack Navigation
    $('#stackPrevBtn').addEventListener('click', () => {
      if (!state.filtered.length) return;
      state.stackIndex = (state.stackIndex - 1 + state.filtered.length) % state.filtered.length;
      renderStackView();
      renderDock();
    });
    $('#stackNextBtn').addEventListener('click', () => {
      if (!state.filtered.length) return;
      state.stackIndex = (state.stackIndex + 1) % state.filtered.length;
      renderStackView();
      renderDock();
    });

    // Wheel scroll on stack deck
    let wheelLock = 0;
    $('#stackDeckViewport').addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaX) < 10 && Math.abs(e.deltaY) < 10) return;
        const now = Date.now();
        if (now - wheelLock < 220 || !state.filtered.length) return;
        wheelLock = now;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (delta > 0) {
          state.stackIndex = (state.stackIndex + 1) % state.filtered.length;
        } else {
          state.stackIndex = (state.stackIndex - 1 + state.filtered.length) % state.filtered.length;
        }
        renderStackView();
        renderDock();
      },
      { passive: true }
    );

    // Studio Controls
    $('#studioCloseBtn').addEventListener('click', () => {
      state.view = state.prevView || 'grid';
      renderAll();
    });

    $('#studioPrevBtn').addEventListener('click', () => stepStudio(-1));
    $('#studioNextBtn').addEventListener('click', () => stepStudio(1));

    $('#cinemaPlayToggle').addEventListener('click', () => {
      state.playing = !state.playing;
      $('#cinemaPlayToggle').textContent = state.playing ? '❚❚ LIVE' : '▶ PAUSED';
    });

    const bindSlider = (id, key, valId) => {
      $(id).addEventListener('input', (e) => {
        const v = Number(e.target.value) / 100;
        state.sliders[key] = v;
        $(valId).textContent = v.toFixed(2);
      });
    };
    bindSlider('#sliderMotion', 'motion', '#valMotion');
    bindSlider('#sliderColor', 'color', '#valColor');
    bindSlider('#sliderIntensity', 'intensity', '#valIntensity');

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const inInput = document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
        return;
      }

      if (e.key === 'Escape') {
        if ($('#redirectOverlay').classList.contains('visible')) {
          $('#redirectCancelBtn').click();
        } else if (state.view === 'studio') {
          state.view = state.prevView || 'grid';
          renderAll();
        } else if (state.query) {
          searchClear.click();
        }
        return;
      }

      if (inInput) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === 'ArrowRight') {
        if (state.view === 'stack') $('#stackNextBtn').click();
        else if (state.view === 'studio') stepStudio(1);
      } else if (e.key === 'ArrowLeft') {
        if (state.view === 'stack') $('#stackPrevBtn').click();
        else if (state.view === 'studio') stepStudio(-1);
      } else if (e.key.toLowerCase() === 's') {
        state.view = state.view === 'stack' ? 'grid' : 'stack';
        renderAll();
      } else if (e.key.toLowerCase() === 'o') {
        if (state.view === 'studio' && state.selectedRepo) openSkillDestination(state.selectedRepo);
        else if (state.view === 'stack' && state.filtered[state.stackIndex]) openSkillDestination(state.filtered[state.stackIndex]);
      }
    });
  }

  function stepStudio(dir) {
    const list = state.filtered.length ? state.filtered : state.repos;
    if (!list.length || !state.selectedRepo) return;
    const idx = list.findIndex((r) => r.id === state.selectedRepo.id);
    const nextIdx = ((idx === -1 ? 0 : idx) + dir + list.length) % list.length;
    state.selectedRepo = list[nextIdx];
    renderStudioView();
    renderDock();
  }

  async function init() {
    bindEvents();

    // Load bundled initial data first for instant zero-latency render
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

    // Check fresh local cache (within 15 min)
    try {
      const cached = JSON.parse(localStorage.getItem('skill_studio_cache_v1') || 'null');
      if (cached && Array.isArray(cached.repos) && cached.repos.length > 0 && Date.now() - cached.ts < 15 * 60 * 1000) {
        state.repos = cached.repos;
      }
    } catch (_) {}

    applyFilters();
    renderAll();
    checkUrlAutoRedirect();
    state.rafId = requestAnimationFrame(tick);

    // Silent background check with GitHub API if online and cache is stale
    if (navigator.onLine && !window.__DISABLE_AUTO_SYNC__) {
      setTimeout(() => syncFromGithub(true), 1400);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
