#!/usr/bin/env node
/**
 * Sync GitHub starred repositories for antuotuo4000 into data/stars.json
 * with two-level categories, theme glow palettes, and filmstrip short codes.
 *
 * Usage:
 *   node scripts/sync-stars.mjs [username] [--from-file /tmp/starred_repos.json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT, 'data', 'stars.json');

const PRIMARY_SECTORS = {
  ui_skills: {
    id: 'ui_skills',
    zh: 'UI 审美技能',
    en: 'UI Skills',
    color: '#6d28d9',
    light: '#8b5cf6',
    glow: 'rgba(124, 58, 237, 0.24)',
  },
  sim_3d: {
    id: 'sim_3d',
    zh: '3D 与仿真',
    en: '3D & Sim',
    color: '#0284c7',
    light: '#38bdf8',
    glow: 'rgba(14, 165, 233, 0.24)',
  },
  design_sys: {
    id: 'design_sys',
    zh: '设计系统',
    en: 'Design Sys',
    color: '#2563eb',
    light: '#60a5fa',
    glow: 'rgba(59, 130, 246, 0.24)',
  },
  diagram: {
    id: 'diagram',
    zh: '图表可视化',
    en: 'Diagram',
    color: '#0d9488',
    light: '#2dd4bf',
    glow: 'rgba(20, 184, 166, 0.24)',
  },
  video: {
    id: 'video',
    zh: '视频与演示',
    en: 'Video',
    color: '#e11d48',
    light: '#fb7185',
    glow: 'rgba(244, 63, 94, 0.22)',
  },
  agents: {
    id: 'agents',
    zh: '智能体与看板',
    en: 'Agents',
    color: '#059669',
    light: '#34d399',
    glow: 'rgba(16, 185, 129, 0.24)',
  },
};

const CURATED_OVERRIDES = {
  'pmndrs/react-three-fiber': {
    primaryId: 'sim_3d',
    subId: 'webgl_3d',
    subZh: 'WebGL / 3D 渲染',
    shortCode: 'R3F',
    zhTitle: 'React 3D 渲染引擎',
    zhDesc: '用声明式 React 组件构建 Three.js 三维场景与实时 WebGL 交互体验。',
    visual: 'fiber3d',
    command: 'npm install three @react-three/fiber',
    theme: '#0284c7',
    themeLight: '#38bdf8',
    glow: 'rgba(14, 165, 233, 0.25)',
    badge: 'THREE.JS',
  },
  'wrong-nebula/sculta': {
    primaryId: 'sim_3d',
    subId: 'cad_rust',
    subZh: 'AI CAD 建模',
    shortCode: 'SCULT',
    zhTitle: '纯 Rust 3D 建模引擎',
    zhDesc: '1.2 MB 轻量纯 Rust B-rep 建模工具，专为 AI Agent 打造的无头 Blender 替代品。',
    visual: 'cadmesh',
    command: 'gh repo clone wrong-nebula/sculta',
    theme: '#c2410c',
    themeLight: '#fb923c',
    glow: 'rgba(234, 88, 12, 0.24)',
    badge: 'RUST · MCP',
  },
  'tunglt1810/tinycharts': {
    primaryId: 'diagram',
    subId: 'statechart',
    subZh: '手绘状态图',
    shortCode: 'TINY',
    zhTitle: '手绘交互状态图集',
    zhDesc: '28 种可点击手绘风格状态图表与架构工作表，直观呈现流程状态机。',
    visual: 'statechart',
    command: 'gh repo clone tunglt1810/tinycharts',
    theme: '#b45309',
    themeLight: '#fbbf24',
    glow: 'rgba(245, 158, 11, 0.24)',
    badge: '28 CHARTS',
  },
  'AirsupHQ/machine-skill': {
    primaryId: 'sim_3d',
    subId: 'physics_sim',
    subZh: '物理与工厂仿真',
    shortCode: 'MACH',
    zhTitle: '一句话物理机械仿真',
    zhDesc: '一句话描述任意机械装置，生成照片级物理交互单页 HTML 与展示短片。',
    visual: 'machine',
    command: 'npx skills add AirsupHQ/machine-skill',
    theme: '#d97706',
    themeLight: '#fb923c',
    glow: 'rgba(249, 115, 22, 0.24)',
    badge: 'PHYSICS',
  },
  'AirsupHQ/factory-skill': {
    primaryId: 'sim_3d',
    subId: 'physics_sim',
    subZh: '物理与工厂仿真',
    shortCode: 'FACT',
    zhTitle: '微缩移轴 3D 工厂仿真',
    zhDesc: '一句话构建可运行的离散事件 3D 工厂仿真与微缩移轴数字孪生场景。',
    visual: 'factory',
    command: 'npx skills add AirsupHQ/factory-skill',
    theme: '#0891b2',
    themeLight: '#22d3ee',
    glow: 'rgba(6, 182, 212, 0.24)',
    badge: '3D SIM',
  },
  'MengTo/threeui': {
    primaryId: 'sim_3d',
    subId: 'webgl_3d',
    subZh: 'WebGL / 3D 渲染',
    shortCode: '3DUI',
    zhTitle: '开源 3D 交互组件目录',
    zhDesc: '社区驱动的 ThreeUI 实时三维交互组件与完整开源源码合集。',
    visual: 'threeui',
    command: 'gh repo clone MengTo/threeui',
    theme: '#4f46e5',
    themeLight: '#818cf8',
    glow: 'rgba(99, 102, 241, 0.25)',
    badge: '3D UI KIT',
  },
  'lobehub/lobehub': {
    primaryId: 'agents',
    subId: 'multi_agent',
    subZh: '超级智能体',
    shortCode: 'LOBE',
    zhTitle: '团队超级智能体平台',
    zhDesc: '将能够自主推进任务并持续进化的 Super-Agents 接入团队日常协作流。',
    visual: 'neural',
    command: 'gh repo clone lobehub/lobehub',
    theme: '#7c3aed',
    themeLight: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.25)',
    badge: 'SUPER AGENTS',
  },
  'elayadesign/ai-design-skills': {
    primaryId: 'ui_skills',
    subId: 'figma_tokens',
    subZh: 'Figma / 设计变量',
    shortCode: 'AIDSN',
    zhTitle: 'AI 落地页与 Figma 技能',
    zhDesc: '面向 Claude Code、Cursor 与 Codex 的模块化落地页与 Figma Token 技能集。',
    visual: 'tokens',
    command: 'npx skills add elayadesign/ai-design-skills',
    theme: '#be185d',
    themeLight: '#f472b6',
    glow: 'rgba(236, 72, 153, 0.24)',
    badge: 'FIGMA + UI',
  },
  'koala73/worldmonitor': {
    primaryId: 'agents',
    subId: 'intel_mcp',
    subZh: '实时监控 / MCP',
    shortCode: 'WORLD',
    zhTitle: '全球实时情报监控看板',
    zhDesc: '开源实时全球地缘、航运要道、市场与国家风险监测仪表盘及 MCP 服务。',
    visual: 'globe',
    command: 'gh repo clone koala73/worldmonitor',
    theme: '#059669',
    themeLight: '#34d399',
    glow: 'rgba(16, 185, 129, 0.25)',
    badge: 'LIVE INTEL',
  },
  'heydamir/unslop': {
    primaryId: 'ui_skills',
    subId: 'anti_slop',
    subZh: '反 AI 模板味',
    shortCode: 'UNSLP',
    zhTitle: '去 AI 味界面精修技能',
    zhDesc: '把平庸的 Vibe-coded AI 界面重塑为具有专业设计感的精致产品 UI。',
    visual: 'unslop',
    command: 'npx skills add heydamir/unslop',
    theme: '#4338ca',
    themeLight: '#818cf8',
    glow: 'rgba(99, 102, 241, 0.25)',
    badge: 'ANTI-SLOP',
  },
  'google-gemini/demolab': {
    primaryId: 'video',
    subId: 'demo_lab',
    subZh: '模型演示脚本',
    shortCode: 'DEMO',
    zhTitle: 'Gemini 官方 Demo 技能库',
    zhDesc: '用于构建与复现 Google Gemini 模型前沿演示的官方 Skills、提示词与脚本。',
    visual: 'prism',
    command: 'gh repo clone google-gemini/demolab',
    theme: '#1d4ed8',
    themeLight: '#60a5fa',
    glow: 'rgba(59, 130, 246, 0.25)',
    badge: 'GEMINI LAB',
  },
  'Vincentwei1021/video-shotcraft': {
    primaryId: 'video',
    subId: 'remotion_video',
    subZh: 'Remotion 动效视频',
    shortCode: 'SHOT',
    zhTitle: '影院级产品宣传片工作台',
    zhDesc: '124 张镜头配方卡、150 个动效预览、节拍同步与剪映导出的 Remotion 视频技能。',
    visual: 'whale',
    command: 'npx skills add Vincentwei1021/video-shotcraft',
    theme: '#0369a1',
    themeLight: '#38bdf8',
    glow: 'rgba(14, 165, 233, 0.26)',
    badge: '124 SHOTS',
  },
  'wandb/openui': {
    primaryId: 'design_sys',
    subId: 'gen_ui',
    subZh: '生成式 UI 工具',
    shortCode: 'OPNUI',
    zhTitle: '自然语言实时 UI 生成器',
    zhDesc: '用自然语言描述想象中的界面，即时渲染并导出可用的 HTML / Tailwind 代码。',
    visual: 'wireframe',
    command: 'gh repo clone wandb/openui',
    theme: '#ca8a04',
    themeLight: '#facc15',
    glow: 'rgba(234, 179, 8, 0.23)',
    badge: 'GEN UI',
  },
  'cathrynlavery/diagram-design': {
    primaryId: 'diagram',
    subId: 'editorial_svg',
    subZh: '编辑级 SVG 图表',
    shortCode: 'DIAGR',
    zhTitle: '杂志级编辑感图表技能',
    zhDesc: '54 种自包含 HTML + SVG 编辑级信息图表，拒绝廉价阴影与默认 Mermaid 样式。',
    visual: 'editorial',
    command: 'npx skills add cathrynlavery/diagram-design',
    theme: '#0f766e',
    themeLight: '#2dd4bf',
    glow: 'rgba(20, 184, 166, 0.25)',
    badge: '54 DIAGRAMS',
  },
  'uiverse-io/galaxy': {
    primaryId: 'design_sys',
    subId: 'ui_components',
    subZh: '开源组件库',
    shortCode: 'GALXY',
    zhTitle: '最大开源 UI 组件星系',
    zhDesc: '海量社区共创、免费可用的纯 CSS 与 Tailwind 微交互 UI 组件源码库。',
    visual: 'galaxy',
    command: 'gh repo clone uiverse-io/galaxy',
    theme: '#6d28d9',
    themeLight: '#a78bfa',
    glow: 'rgba(139, 92, 246, 0.25)',
    badge: 'CSS / TW',
  },
  'arwes/arwes': {
    primaryId: 'design_sys',
    subId: 'ui_components',
    subZh: '开源组件库',
    shortCode: 'ARWES',
    zhTitle: '未来科幻 Web UI 框架',
    zhDesc: '充满赛博朋克与声效动效的科幻风格 React HUD 界面框架。',
    visual: 'scifi',
    command: 'npm install @arwes/react',
    theme: '#0e7490',
    themeLight: '#22d3ee',
    glow: 'rgba(6, 182, 212, 0.25)',
    badge: 'SCI-FI UI',
  },
  'meta/astryx': {
    primaryId: 'design_sys',
    subId: 'agent_ds',
    subZh: 'Agent 设计规范',
    shortCode: 'ASTRX',
    zhTitle: 'Meta 开源 Agent 设计系统',
    zhDesc: '高度可定制、原生面向 AI Coding Agent 协作的开源设计系统。',
    visual: 'astryx',
    command: 'gh repo clone meta/astryx',
    theme: '#1d4ed8',
    themeLight: '#60a5fa',
    glow: 'rgba(37, 99, 235, 0.25)',
    badge: 'META DESIGN',
  },
  'GoogleChrome/modern-web-guidance': {
    primaryId: 'design_sys',
    subId: 'agent_ds',
    subZh: 'Agent 设计规范',
    shortCode: 'WEBGD',
    zhTitle: 'Chrome 现代 Web 指南',
    zhDesc: '让你的 AI 编程助手始终掌握最新现代 Web 平台能力与性能最佳实践。',
    visual: 'chrome',
    command: 'npx skills add GoogleChrome/modern-web-guidance',
    theme: '#15803d',
    themeLight: '#4ade80',
    glow: 'rgba(34, 197, 94, 0.24)',
    badge: 'WEB SPEC',
  },
  'Nutlope/hallmark': {
    primaryId: 'ui_skills',
    subId: 'anti_slop',
    subZh: '反 AI 模板味',
    shortCode: 'HALLM',
    zhTitle: '反 AI 模板感设计技能',
    zhDesc: '面向 Claude Code、Cursor 与 Codex 的高质感反平庸前端设计技能。',
    visual: 'hallmark',
    command: 'npx skills add Nutlope/hallmark',
    theme: '#be123c',
    themeLight: '#fb7185',
    glow: 'rgba(244, 63, 94, 0.24)',
    badge: 'CRAFT UI',
  },
  'Leonxlnx/taste-skill': {
    primaryId: 'ui_skills',
    subId: 'anti_slop',
    subZh: '反 AI 模板味',
    shortCode: 'TASTE',
    zhTitle: '赋予编程 Agent 艺术品味',
    zhDesc: '融合艺术指导、参考图控制与浏览器视觉自检的前端审美增强技能。',
    visual: 'taste',
    command: 'npx skills add Leonxlnx/taste-skill',
    theme: '#6d28d9',
    themeLight: '#a78bfa',
    glow: 'rgba(139, 92, 246, 0.26)',
    badge: 'ART DIRECT',
  },
  'nextlevelbuilder/ui-ux-pro-max-skill': {
    primaryId: 'ui_skills',
    subId: 'ux_review',
    subZh: '全平台 UI/UX 评审',
    shortCode: 'UUPM',
    zhTitle: '全平台 UI/UX 设计智能',
    zhDesc: '覆盖 Web、移动端与桌面端的跨平台专业 UI/UX 设计智能引擎。',
    visual: 'uupm',
    command: 'npx skills add nextlevelbuilder/ui-ux-pro-max-skill',
    theme: '#0369a1',
    themeLight: '#38bdf8',
    glow: 'rgba(14, 165, 233, 0.25)',
    badge: 'UI/UX PRO',
  },
  'dickwu/apple-design-skill': {
    primaryId: 'ui_skills',
    subId: 'ux_review',
    subZh: '全平台 UI/UX 评审',
    shortCode: 'APPLE',
    zhTitle: 'Apple HIG 跨平台评审',
    zhDesc: '基于 Apple 人机界面指南的 UI/UX 评审技能，支持液态玻璃与多端规范。',
    visual: 'apple',
    command: 'npx skills add dickwu/apple-design-skill',
    theme: '#334155',
    themeLight: '#94a3b8',
    glow: 'rgba(100, 116, 139, 0.25)',
    badge: 'APPLE HIG',
  },
};

function inferPrimaryId(repo) {
  const hay = `${repo.full_name} ${repo.description || ''} ${(repo.topics || []).join(' ')}`.toLowerCase();
  if (/video|remotion|motion|shot|film|promo|demo/.test(hay)) return 'video';
  if (/diagram|chart|mermaid|svg|graph|statechart/.test(hay)) return 'diagram';
  if (/three|3d|blender|cad|rust.*model|physics|factory|simulat/.test(hay)) return 'sim_3d';
  if (/skill|slop|taste|hig|ui-ux|figma/.test(hay)) return 'ui_skills';
  if (/agent|monitor|intelligence|mcp|lobe/.test(hay)) return 'agents';
  return 'design_sys';
}

function normalizeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function makeShortCode(name) {
  const clean = String(name || 'SKL').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return clean.slice(0, 5) || 'SKILL';
}

function enrichRepo(raw, index) {
  const override = CURATED_OVERRIDES[raw.full_name] || {};
  const homepage = normalizeUrl(raw.homepage);
  const primaryId = override.primaryId || inferPrimaryId(raw);
  const sector = PRIMARY_SECTORS[primaryId] || PRIMARY_SECTORS.design_sys;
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
    short_code: override.shortCode || makeShortCode(raw.name),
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
    primary_id: primaryId,
    category: sector.en,
    category_zh: sector.zh,
    sub_id: override.subId || (raw.language ? `lang_${raw.language.toLowerCase()}` : 'general'),
    sub_zh: override.subZh || (raw.language || '通用技能'),
    visual: override.visual || 'tokens',
    theme: override.theme || sector.color,
    theme_light: override.themeLight || sector.light,
    glow: override.glow || sector.glow,
    accent: override.themeLight || sector.light,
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
    sectors: Object.values(PRIMARY_SECTORS),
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
