# Antuotuo Skill Studio

`@antuotuo4000` 的个人 GitHub 收藏 Skill 与网站展馆，参考 **Astra Motion Studio** 的极简画廊式交互美学设计，包含：

- **网格总览视图（Grid View）**：5 列画廊式陈列，每个 GitHub 收藏项目都配有专属程序化实时动效缩略图、站点/仓库标识与悬浮 `Open ↗` 一键直达按钮。
- **3D 扇形卡片栈视图（The Stack）**：点击顶部 `The stack` 胶囊切换至 3D 透视扇形卡片叠层浏览，右侧悬浮卡片展示项目详情与 `Open ↗` 直达入口（支持滚轮与 `←` / `→` 方向键切换）。
- **交互式详情工作台（Detail Studio）**：点击任意卡片展开全功能交互画布，包含 3 组可实时操控画面的滑块（`MOTION` / `COLOR` / `INTENSITY`）、NLE 时间轴式元数据轨道、一键复制 CLI 命令栏及 4 项核心指标卡片。
- **自动跳转与直达模式**：
  - 顶部一键开启 **`直达跳转`** 模式后，点击任意卡片直接跳转其官网（无独立官网则跳转 GitHub 仓库）；
  - 支持 URL 自动跳转参数：`?go=<仓库名或序号>` 或 `#go/<仓库名或序号>`（如 `?go=taste-skill`、`?go=12`），打开即自动倒计时跳转目标网站；
  - 搜索框输入关键词后按 `Enter` 直接跳转首个匹配项目。
- **GitHub 收藏自动同步**：内置 `data/stars.json` 零延迟加载，同时支持页面右上角 `LIVE` 按钮实时拉取 `api.github.com/users/antuotuo4000/starred`，并附带 GitHub Actions 定时同步与 Pages 自动部署工作流。

## 本地同步收藏数据

```bash
node scripts/sync-stars.mjs antuotuo4000
```

## 快捷键

- `Ctrl K` / `⌘ K` 或 `/`：聚焦搜索栏（输入后按 `Enter` 直接跳转首个匹配站点）
- `S`：在网格视图与 3D 卡片栈之间切换
- `←` / `→`：切换上一个 / 下一个 Skill
- `O`：直接打开当前 Skill 目标网站
- `Esc`：关闭详情工作台或清空搜索