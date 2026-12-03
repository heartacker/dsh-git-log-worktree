# dsh-git-log-worktree

[![npm version](https://img.shields.io/npm/v/dsh-git-log-worktree?logo=npm)](https://www.npmjs.com/package/dsh-git-log-worktree)
[![GitHub stars](https://img.shields.io/github/stars/heartacker/dsh-git-log-worktree?logo=github)](https://github.com/heartacker/dsh-git-log-worktree/stargazers)
[![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![CI](https://github.com/heartacker/dsh-git-log-worktree/actions/workflows/ci.yml/badge.svg)](https://github.com/heartacker/dsh-git-log-worktree/actions/workflows/ci.yml)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-Plugin-6f42c1)](https://github.com/heartacker/dsh-git-log-worktree)

[English](README.md) | 中文

> [!TIP]
> 开源靠爱发电，也可以靠投喂 —— 一点 token、一杯咖啡，都会变成下一行代码。

| ⚡ 买点 token · 让 AI 写得更 6 | ☕ 请喝杯咖啡 · 给作者提提神 |
| :---: | :---: |
| ![微信收款码 · 给 AI 买 token](docs/sponsor-wechat.png) | ![支付宝收款码 · 请作者喝咖啡](docs/sponsor-alipay.png) |
| 微信扫一扫 | 支付宝扫一扫 |

DeepSeek Harness「变更请求与工作树」面板的增强插件，补齐五件官方面板不做的事：

| 能力 | 说明 |
|---|---|
| **对话中途绑定** | agent 在对话中途用 `create_worktree` 创建的工作树，也关联进面板（官方只认首条消息前复选框流程创建的） |
| **目录跟随** | 每次创建都记入历史；会话 `cd` 进自己创建过的任一工作树，面板自动重绑到那一个；离开时回到最新创建的 |
| **文件树折叠控制** | 文件树（侧栏与"全部文件"下拉菜单）新增"全部折叠 / 全部展开"按钮 |
| **智能解除** | agent 用 `git worktree remove` 收尾清理（无论是否删分支）视为完工：下一条消息直接在项目目录继续，不再弹恢复卡片 |
| **会话头部分支徽章** | 会话标题行常驻显示当前分支——工作树内显示绑定工作树的，其他位置显示检出的 |

绑定后面板的表现与官方一致：工作区行显示分支角标、变更标签页把该工作树作为会话的检出、本地变更以其**基准提交**为对比基准（无需代码托管远端）、目录被删后出现恢复卡片。

```mermaid
flowchart LR
    agent["Agent<br/>create_worktree"] --> svc["worktree 服务<br/>建分支 + 检出 + 记录"]
    svc -->|"plugin:worktree/created"| proj["forgeWorktree 投影<br/>本插件放宽规则"]
    proj -->|"绑定 created + history"| panel["变更请求面板"]
    panel --> chip["会话行<br/>分支角标"]
    panel --> local["本地变更<br/>对比基准提交"]
    panel --> restore["目录被删后<br/>恢复卡片"]
    style proj fill:#e8f2ff,stroke:#5b9bd5,stroke-width:2px
```

## 安装

### 命令行一键安装

```bash
dsh plugin --profile web add dsh-git-log-worktree
```

### 复制给 AI 助手安装

> [!TIP]
> **懒人一键装**：把下面代码块整段复制、粘贴给你的 DSH AI 助手，它会帮你装好 👇

```text
为我的 DeepSeek Harness 安装插件 dsh-git-log-worktree ——
「变更请求与工作树」面板增强：对话中途绑定工作树、目录跟随历史、文件树折叠按钮、智能解除、会话头部分支徽章。
GitHub 仓库：https://github.com/heartacker/dsh-git-log-worktree
包名：dsh-git-log-worktree
请执行：dsh plugin --profile web add dsh-git-log-worktree
  或：dsh plugin install file:<仓库本地路径>           （从本地 clone 安装）
```

### 从本地目录安装

```powershell
dsh plugin install file:C:/path/to/dsh-git-log-worktree
```

安装后保持官方「变更请求与工作树」（Change requests & worktrees）组合包**启用**——本插件只禁用其中的 `forge-panel` 行并以自己的行替换它，`worktree`、`tool-worktree`、`forge`、`forge-github`、`forge-session` 仍从官方包加载。

安装或移除后**刷新一次页面**（F5）让新的客户端模块随启动图加载。

## 使用指南

### 1. 对话中途创建工作树

在任意 git 仓库的会话里，直接让 agent 创建工作树：

> 帮我隔离这次改动：create_worktree，名字用 dsh/feat/xxx

创建后面板（右侧栏「变更请求」标签）立刻关联：工作区行的分支角标、以基准提交为底的本地变更、恢复流程全部可用。命名建议遵循 `dsh/<类型>/<简短描述>`（feat / fix / chore / docs / refactor），可写进 `~/.dsh/AGENTS.md` 作为全局规则。

```mermaid
sequenceDiagram
    autonumber
    participant S as 会话
    participant W as worktree 服务
    participant P as 投影
    participant U as 面板
    rect rgb(240, 240, 240)
        Note over S,U: 官方流程——首条消息前的复选框
        S->>W: 请求工作树，from = main
        W->>P: created 记录，首轮之前
        P->>U: 绑定，已知基准分支
    end
    rect rgb(232, 245, 233)
        Note over S,U: 本插件——对话中途的工具调用
        S->>W: create_worktree
        W->>P: created 记录，首轮之后
        P--xU: 官方规则忽略
        P->>U: 放宽规则绑定最新 + 记入 history
    end
```

### 2. 查看与切换历史工作树

一个会话先后创建多个工作树后：

- **看清单**：仓库里 `git worktree list`，或看 `.agents/worktrees/` 目录（工作树都收在仓库的 `.agents/worktrees/<名字>` 下）；
- **切回某一个**：让 agent `working_directory cd <那个工作树的路径>`（或直接说"切到 xxx 工作树"）——面板自动重绑到它，显示它的分支和本地变更；
- 会话不在任何自建工作树内时，面板绑定**最新**创建的那个。

```mermaid
flowchart LR
    a["创建工作树 A"] --> b["创建工作树 B<br/>绑定 = B（最新）"]
    b -->|"cd 进 A"| c["绑定 = A<br/>面板跟随当前目录"]
    c -->|"cd 离开 A"| b
```

### 3. 文件树与折叠按钮

- 变更标签页容器宽度 **≥ 760px** 时，左侧出现可拖宽（200–600px）的文件树；低于 760px 自动退回"全部文件"下拉框。工具栏的树形图标按钮可切换 左侧 → 右侧 → 隐藏。
- 文件树搜索框下方有 **全部折叠 / 全部展开** 按钮（作用于目录树）；工具栏的 ⌃⌄ 双箭头按钮折叠/展开 **diff 文件段**（窄工具栏时收进"更多"菜单）。

```mermaid
flowchart TD
    w{"变更标签页宽度"}
    w -->|"≥ 760px"| t["左侧文件树，200-600px<br/>拖动分割条调宽<br/>搜索框下方：全部折叠 / 全部展开"]
    w -->|"更窄"| m["「全部文件」下拉框<br/>同样带折叠按钮"]
    t --> d["diff 视图"]
    m --> d
    d --> n["工具栏 ⌃⌄ 按钮<br/>折叠 diff 文件段"]
```

### 4. 智能解除已清理的工作树

agent 在工作树里开发完、用 `git worktree remove` 清理（可顺带删掉分支）——这是完工，不是事故：下一条消息直接在项目目录继续，不再停在恢复卡片上。目录消失但 git 注册和分支都还在（外部误删的特征）时，仍然弹官方卡片，保留"恢复 / 在项目目录继续"两个选项。

### 5. 会话头部的分支徽章

会话标题行（"定时任务 · 子智能体 · 全宽"那一排）常驻一枚紧凑徽章，**永远显示**：会话处于绑定工作树内时显示**分支 @ 基准提交**；在其他 git 检出里显示**当前分支**（链接工作树带 `· worktree` 标记，游离头显示"未在分支上"）；**不在 git 仓库内时提示"当前目录不是 Git 仓库"**。悬停显示完整路径；创建中/恢复中（有自己的卡片）时隐藏。

## 配置

无独立配置项。面板的 Config（git 超时、分支数上限等）沿用官方 `forge-panel` 的模式与默认值，可在插件页 `dsh-git-log-worktree` 行上调整。

## 已知限制

- 中途绑定没有基准**分支名**（服务记录只带基准提交），悬停提示显示提交号而非分支名。
- 每会话一个绑定：按当前目录所在的工作树，否则最新创建的；其他历史工作树以普通 git 工作树存在。
- `client.js` 是当前安装的官方面板构建的**补丁副本**（改了模块 id + 增补折叠按钮）。DSH 升级改变面板包结构时本插件会 loudly 失败——按下面「再生成 client.js」更新，或先移除本插件。

## 开发者指南

### 目录结构

```
dsh-git-log-worktree/
├── index.js           宿主半边：经运行中 Loader 动态导入官方包，替换面板行，注册时替换投影
├── relax.js           投影规则（纯函数）：中途绑定 + 目录跟随 + 历史记录
├── client.js          官方面板客户端构建的补丁副本（见下）
├── cordis.patch.yml   行补丁：禁用 forge-panel，插入 dsh-git-log-worktree 行
├── locale/            插件页标题与描述（zh / en）
├── docs/DETAIL*.md    插件详情页文档（双语）
└── icon.svg           插件图标
```

宿主半边**不能静态 import `@deepseek-ai/*`**（Node 会从本包目录解析而失败），因此通过运行中 Loader 的 `internal.import` 以安装目录为锚解析——这也保证拿到与运行时相同的模块实例（同一个 `Service.init` symbol）。

### 投影替换的工作方式

面板服务初始化时向 `sessionProjections` 注册 `forgeWorktree` 投影。本插件在注册瞬间把定义替换为放宽版（`relax.js`）：

- `stateVersion` 比官方高 2（v6 曾发布过一版无历史的规则，加 `history` 字段需再抬一次），安装后既有会话自动重折叠、移除后折回官方语义；
- `stateSchema` 显式扩展 `history` 字段（官方是 `.strict()` 模式，必须显式扩展）；
- 折叠规则：首条消息前的复选框流程**原样**走官方规则；`step/start` 之后的 `plugin:worktree/created` 记录也绑定（取最新）；此后每次目录变更，绑定重选为"包含当前目录的那一个，否则最新"。

行激活还容忍装载器的换行竞态：官方行的投影注册可能尚未释放，新行就已激活，因此 init 带退避重试（投影注册是官方 init 的第一个操作，整段重试是干净的）。

### 测试

运行完整测试套件（宿主与脚本语法检查、`scripts/test-bar.mjs` 及 `scripts/test-relax.mjs`）：

```sh
npm test
```

### DSH 升级后再生成 client.js

一条命令从安装的官方构建完整重产派生包——模块 id 重打、sourceMap 剥离、树折叠按钮、会话头分支徽章全部在内：

```sh
node scripts/regenerate-client.mjs     # 覆写 client.js
npm test                               # 语法检查 + test-bar.mjs + test-relax.mjs
node --check client.js                 # 语法检查
dsh plugin remove dsh-git-log-worktree
dsh plugin install file:<本目录>
```

`--out <路径>` 可干运行到别处。每个锚点必须恰好命中一次；上游改形会让脚本大声中止，而不是写出坏包。徽章组件的可读源码在 `scripts/bar-component.mjs`，`scripts/test-bar.mjs` 钉死它的 `useSyncExternalStore` 引用稳定性契约（新对象的 选择器曾把 React 打进无限重渲染、拖崩输入区——这类 bug 现在会被测试拦下）。

从打包的 Desktop 布局里读官方构建需要 ASAR 感知的 node：把 `DSH_INSTALL_DIR` 指到安装的 `.../@deepseek-ai/dsh` 包目录，用自带 Electron node 以 `ELECTRON_RUN_AS_NODE` 模式运行脚本。

### 发布

1. 在 `package.json` 补上 `repository`、`author`；
2. 更新 `version`，提交 git；
3. `npm publish`——提交前确认 `registry.npmjs.org/dsh-git-log-worktree` 的 `dist-tags.latest` 是你的版本且 tarball 能下载（新包名可能先出现 `0.0.0-stage` 占位）；
4. 向 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 提交 PR：新增 `data/plugins/<owner>__dsh-git-log-worktree.yml`（分类 `git`）。合并后目录的 npm 包与 CDN 索引自动更新。

> **许可注意**：`client.js` 包含 DeepSeek 官方面板构建的派生副本。DSH 及其面板包以 MIT 发布；发布前请核对当时安装的 `@deepseek-ai/dsh-experimental-client-ui-forge` 的 `license` 字段。

### 截图（市场详情页）

在 `assets/` 下放 1–8 张图，并在 `package.json` 旁加 `screenshots.json`：

```json
["assets/screenshot-1.png", "assets/screenshot-2.png"]
```

建议拍：① 变更标签页拉宽后树栏 + 折叠按钮，② 对话中途 `create_worktree` 后会话行的分支角标，③ 工作树缺失时的恢复卡片。市场卡片图标需要位图（`png/jpg/webp`，约 96px 方形）；**不收 SVG**——不提供则回退到你的 GitHub 头像。

### 回滚

```powershell
dsh plugin remove dsh-git-log-worktree
```

官方 `forge-panel` 行自动恢复，所有会话按官方规则重新折叠。

---

兼容性：DSH 0.2.2-rc.5（面板包 `@deepseek-ai/dsh-experimental-client-ui-forge` 同版本）。
