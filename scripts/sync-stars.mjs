#!/usr/bin/env node
/**
 * Sync GitHub starred repositories for antuotuo4000 into data/stars.json.
 * Usage:
 *   node scripts/sync-stars.mjs [username] [--from-file /tmp/starred_repos.json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT, 'data', 'stars.json');

const CURATED_OVERRIDES = {
  'pmndrs/react-three-fiber': {
    category: '3D & Sim',
    zhTitle: 'React 3D 渲染引擎',
    zhDesc: '用声明式 React 组件构建 Three.js 三维场景与实时 WebGL 体验。',
    headline: ['Compose 3D.', 'React native.', 'Ship scenes.'],
    visual: 'fiber3d',
    command: 'npm install three @react-three/fiber',
    accent: '#38bdf8',
    badge: 'THREE.JS',
  },
  'wrong-nebula/sculta': {
    category: '3D & Sim',
    zhTitle: '纯 Rust 3D 建模引擎',
    zhDesc: '1.2 MB 轻量纯 Rust B-rep 建模引擎，专为 AI Agent 打造的无头 Blender 替代品。',
    headline: ['Model pure.', '1.2MB Rust.', 'Agent CAD.'],
    visual: 'cadmesh',
    command: 'gh repo clone wrong-nebula/sculta',
    accent: '#f97316',
    badge: 'RUST · MCP',
  },
  'tunglt1810/tinycharts': {
    category: 'Diagram',
    zhTitle: '手绘交互状态图集',
    zhDesc: '28 种可点击手绘风格状态图表与架构工作表，直观表达系统流转。',
    headline: ['Sketch logic.', 'Click states.', 'Map flows.'],
    visual: 'statechart',
    command: 'gh repo clone tunglt1810/tinycharts',
    accent: '#f59e0b',
    badge: '28 CHARTS',
  },
  'AirsupHQ/machine-skill': {
    category: '3D & Sim',
    zhTitle: '一句话物理机械仿真',
    zhDesc: '一句话描述任意机械装置，生成照片级物理交互单页 HTML 与展示短片。',
    headline: ['Describe it.', 'Run physics.', 'Film it.'],
    visual: 'machine',
    command: 'npx skills add AirsupHQ/machine-skill',
    accent: '#fb923c',
    badge: 'PHYSICS',
  },
  'AirsupHQ/factory-skill': {
    category: '3D & Sim',
    zhTitle: '微缩移轴 3D 工厂仿真',
    zhDesc: '一句话构建可运行的离散事件 3D 工厂仿真与微缩移轴数字孪生场景。',
    headline: ['Prompt plants.', 'Run events.', 'Watch flow.'],
    visual: 'factory',
    command: 'npx skills add AirsupHQ/factory-skill',
    accent: '#22d3ee',
    badge: '3D SIM',
  },
  'MengTo/threeui': {
    category: '3D & Sim',
    zhTitle: '开源 3D 交互组件目录',
    zhDesc: '社区驱动的 ThreeUI 实时三维交互组件与完整开源代码集合。',
    headline: ['Depth UI.', 'Live 3D.', 'Open source.'],
    visual: 'threeui',
    command: 'gh repo clone MengTo/threeui',
    accent: '#818cf8',
    badge: '3D UI KIT',
  },
  'lobehub/lobehub': {
    category: 'Agents',
    zhTitle: '团队超级智能体平台',
    zhDesc: '将能够自主完成任务并持续进化的 Super-Agents 接入团队日常协作流。',
    headline: ['Team agents.', 'Work smart.', 'Evolve fast.'],
    visual: 'neural',
    command: 'gh repo clone lobehub/lobehub',
    accent: '#a855f7',
    badge: 'SUPER AGENTS',
  },
  'elayadesign/ai-design-skills': {
    category: 'UI Skills',
    zhTitle: 'AI 落地页与 Figma 技能',
    zhDesc: '面向 Claude Code、Cursor 与 Codex 的模块化落地页及 Figma 设计变量技能集。',
    headline: ['Real tokens.', 'Clean layout.', 'Zero slop.'],
    visual: 'tokens',
    command: 'npx skills add elayadesign/ai-design-skills',
    accent: '#ec4899',
    badge: 'FIGMA + UI',
  },
  'koala73/worldmonitor': {
    category: 'Agents',
    zhTitle: '全球实时情报监控看板',
    zhDesc: '开源实时全球地缘、航运要道、市场与国家风险监测大屏及 MCP 服务。',
    headline: ['Track earth.', 'Live signals.', 'Global intel.'],
    visual: 'globe',
    command: 'gh repo clone koala73/worldmonitor',
    accent: '#10b981',
    badge: 'LIVE INTEL',
  },
  'heydamir/unslop': {
    category: 'UI Skills',
    zhTitle: '去 AI 味界面精修技能',
    zhDesc: '把平庸的 Vibe-coded AI 界面重塑为具有真实设计感的精致产品 UI。',
    headline: ['Kill slop.', 'Refine craft.', 'Ship design.'],
    visual: 'unslop',
    command: 'npx skills add heydamir/unslop',
    accent: '#6366f1',
    badge: 'ANTI-SLOP',
  },
  'google-gemini/demolab': {
    category: 'Video',
    zhTitle: 'Gemini 官方 Demo 技能库',
    zhDesc: '用于构建与复现 Google Gemini 模型前沿演示的官方 Skills、提示词与脚本。',
    headline: ['Prompt labs.', 'Build demos.', 'Show Gemini.'],
    visual: 'prism',
    command: 'gh repo clone google-gemini/demolab',
    accent: '#3b82f6',
    badge: 'GEMINI LAB',
  },
  'Vincentwei1021/video-shotcraft': {
    category: 'Video',
    zhTitle: '影院级产品宣传片工作台',
    zhDesc: '124 张镜头配方卡、150 个动效预览、节拍同步与剪映导出的 Remotion 视频技能。',
    headline: ['Write it.', 'Render it.', 'Ship it.'],
    visual: 'whale',
    command: 'npx skills add Vincentwei1021/video-shotcraft',
    accent: '#3b82f6',
    badge: '124 SHOTS',
  },
  'wandb/openui': {
    category: 'Design Sys',
    zhTitle: '自然语言实时 UI 生成器',
    zhDesc: '用自然语言描述你的想象，即时渲染并迭代可导出的现代前端界面。',
    headline: ['Imagine UI.', 'Render live.', 'Export clean.'],
    visual: 'wireframe',
    command: 'gh repo clone wandb/openui',
    accent: '#facc15',
    badge: 'GEN UI',
  },
  'cathrynlavery/diagram-design': {
    category: 'Diagram',
    zhTitle: '杂志级编辑感图表技能',
    zhDesc: '54 种编辑级自包含 HTML + SVG 图表，拒绝廉价阴影与默认 Mermaid 样式。',
    headline: ['Sharp SVG.', '54 diagrams.', 'Editorial ink.'],
    visual: 'editorial',
    command: 'npx skills add cathrynlavery/diagram-design',
    accent: '#14b8a6',
    badge: '54 DIAGRAMS',
  },
  'uiverse-io/galaxy': {
    category: 'Design Sys',
    zhTitle: '最大开源 UI 组件星系',
    zhDesc: '海量社区共创、免费可用的纯 CSS 与 Tailwind 微交互组件源码合集。',
    headline: ['Browse galaxy.', 'Copy CSS.', 'Elevate UI.'],
    visual: 'galaxy',
    command: 'gh repo clone uiverse-io/galaxy',
    accent: '#a78bfa',
    badge: 'CSS / TW',
  },
  'arwes/arwes': {
    category: 'Design Sys',
    zhTitle: '未来科幻 Web UI 框架',
    zhDesc: '充满赛博朋克与声效动效的科幻风格 React HUD Web 界面框架。',
    headline: ['Sci-fi HUD.', 'Neon frame.', 'Future UI.'],
    visual: 'scifi',
    command: 'npm install @arwes/react',
    accent: '#06b6d4',
    badge: 'SCI-FI UI',
  },
  'meta/astryx': {
    category: 'Design Sys',
    zhTitle: 'Meta 开源 Agent 设计系统',
    zhDesc: '高度可定制、原生面向 AI Coding Agent 协作的开源设计系统。',
    headline: ['System first.', 'Agent ready.', 'Scale fast.'],
    visual: 'astryx',
    command: 'gh repo clone meta/astryx',
    accent: '#2563eb',
    badge: 'META DESIGN',
  },
  'GoogleChrome/modern-web-guidance': {
    category: 'Design Sys',
    zhTitle: 'Chrome 现代 Web 指南',
    zhDesc: '让你的 AI 编程助手始终掌握最新现代 Web 标准与性能最佳实践。',
    headline: ['Modern web.', 'Chrome spec.', 'Always fresh.'],
    visual: 'chrome',
    command: 'npx skills add GoogleChrome/modern-web-guidance',
    accent: '#22c55e',
    badge: 'WEB SPEC',
  },
  'Nutlope/hallmark': {
    category: 'UI Skills',
    zhTitle: '反 AI 模板感设计技能',
    zhDesc: '面向 Claude Code、Cursor 与 Codex 的高质感反平庸前端设计技能。',
    headline: ['Set taste.', 'Break tropes.', 'Craft pages.'],
    visual: 'hallmark',
    command: 'npx skills add Nutlope/hallmark',
    accent: '#f43f5e',
    badge: 'CRAFT UI',
  },
  'Leonxlnx/taste-skill': {
    category: 'UI Skills',
    zhTitle: '赋予编程 Agent 艺术品味',
    zhDesc: '融合艺术指导、参考图控制与浏览器实机校验的前端审美增强技能。',
    headline: ['Give taste.', 'Art direct.', 'Check live.'],
    visual: 'taste',
    command: 'npx skills add Leonxlnx/taste-skill',
    accent: '#8b5cf6',
    badge: 'ART DIRECT',
  },
  'nextlevelbuilder/ui-ux-pro-max-skill': {
    category: 'UI Skills',
    zhTitle: '全平台 UI/UX 设计智能',
    zhDesc: '覆盖 Web、移动端与桌面端的跨平台专业 UI/UX 设计智能引擎。',
    headline: ['Pro UX.', 'Multi-stack.', 'Max craft.'],
    visual: 'uupm',
    command: 'npx skills add nextlevelbuilder/ui-ux-pro-max-skill',
    accent: '#0ea5e9',
    badge: 'UI/UX PRO',
  },
  'dickwu/apple-design-skill': {
    category: 'UI Skills',
    zhTitle: 'Apple HIG 跨平台评审',
    zhDesc: '基于 Apple 人机界面指南的跨平台 UI/UX 设计评审技能，支持液态玻璃美学。',
    headline: ['Apple HIG.', 'Liquid glass.', 'Pure clarity.'],
    visual: 'apple',
    command: 'npx skills add dickwu/apple-design-skill',
    accent: '#64748b',
    badge: 'APPLE HIG',
  },
};

function inferCategory(repo) {
  const hay = `${repo.full_name} ${repo.description || ''} ${(repo.topics || []).join(' ')}`.toLowerCase();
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
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function enrichRepo(raw, index) {
  const override = CURATED_OVERRIDES[raw.full_name] || {};
  const homepage = normalizeUrl(raw.homepage);
  const category = override.category || inferCategory(raw);
  const primaryUrl = homepage || raw.html_url;
  const displayHost = primaryUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  const description =
    raw.description ||
    (raw.full_name === 'elayadesign/ai-design-skills'
      ? 'A growing collection of design skills for AI coding tools — Claude Code, Cursor, Codex, and Windsurf.'
      : 'Starred GitHub skill & developer resource.');

  return {
    id: raw.id || index + 1,
    index: index + 1,
    name: raw.name,
    full_name: raw.full_name,
    owner: raw.owner?.login || raw.owner,
    owner_avatar: raw.owner?.avatar_url || raw.owner_avatar || '',
    html_url: raw.html_url,
    homepage,
    primary_url: primaryUrl,
    display_host: displayHost,
    description,
    zh_title: override.zhTitle || raw.name,
    zh_desc: override.zhDesc || description,
    headline: override.headline || ['Explore it.', 'Inspect it.', 'Open live.'],
    category,
    visual: override.visual || 'tokens',
    accent: override.accent || '#4f6ef7',
    badge: override.badge || (raw.language ? raw.language.toUpperCase() : 'SKILL'),
    command: override.command || `git clone ${raw.html_url}.git`,
    language: raw.language || 'Markdown',
    stargazers_count: raw.stargazers_count || 0,
    forks_count: raw.forks_count || 0,
    open_issues_count: raw.open_issues_count || 0,
    license: raw.license?.spdx_id || raw.license || 'OSS',
    topics: Array.isArray(raw.topics) ? raw.topics : [],
    updated_at: raw.updated_at || new Date().toISOString(),
    pushed_at: raw.pushed_at || raw.updated_at || new Date().toISOString(),
  };
}

async function fetchStarredFromApi(username) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'antuotuo-skill-studio',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/starred?per_page=100&page=${page}`,
      { headers }
    );
    if (!res.ok) {
      throw new Error(`GitHub API failed (${res.status}): ${await res.text()}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

async function main() {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf('--from-file');
  const fromFile = fileIdx !== -1 ? args[fileIdx + 1] : null;
  const username = args.find((a, i) => !a.startsWith('--') && i !== fileIdx + 1) || 'antuotuo4000';

  let rawRepos;
  if (fromFile) {
    rawRepos = JSON.parse(fs.readFileSync(fromFile, 'utf8'));
  } else {
    rawRepos = await fetchStarredFromApi(username);
  }

  const enriched = rawRepos.map((repo, idx) => enrichRepo(repo, idx));
  const payload = {
    username,
    profile_url: `https://github.com/${username}`,
    synced_at: new Date().toISOString(),
    total: enriched.length,
    total_stars: enriched.reduce((sum, r) => sum + (r.stargazers_count || 0), 0),
    repos: enriched,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Synced ${enriched.length} starred repos for @${username} -> ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
