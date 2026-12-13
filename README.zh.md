# dsh-git-log-worktree — 「变更请求」面板增强

[![npm version](https://img.shields.io/npm/v/dsh-git-log-worktree?logo=npm)](https://www.npmjs.com/package/dsh-git-log-worktree)
[![GitHub stars](https://img.shields.io/github/stars/heartacker/dsh-git-log-worktree?logo=github)](https://github.com/heartacker/dsh-git-log-worktree/stargazers)
[![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![CI](https://github.com/heartacker/dsh-git-log-worktree/actions/workflows/ci.yml/badge.svg)](https://github.com/heartacker/dsh-git-log-worktree/actions/workflows/ci.yml)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-Plugin-6f42c1)](https://github.com/heartacker/dsh-git-log-worktree)

[English](README.md) | 中文

DeepSeek Harness「变更请求与工作树」面板的增强插件。宿主半（`index.js`）替换官方
`forge-panel` 行、在投影注册瞬间换上放宽规则、挂出多仓库路由；客户端半**不再随包分发
静态副本**——每次宿主启动时从本机安装的官方面板构建在内存中组合（`client-patch.js`），
天然贴合你实际安装的版本。补齐六件官方面板不做的事：

| 能力 | 说明 |
|---|---|
| **对话中途绑定** | agent 在对话中途用 `create_worktree` 创建的工作树，也关联进面板（官方只认首条消息前复选框流程创建的） |
| **目录跟随** | 每次创建都记入历史；会话 `cd` 进自己创建过的任一工作树，面板自动重绑到那一个；离开时回到最新创建的 |
| **文件树折叠控制** | 文件树（侧栏与"全部文件"下拉菜单）新增"全部折叠 / 全部展开"按钮 |
| **智能解除** | agent 用 `git worktree remove` 收尾清理（无论是否删分支）视为完工：下一条消息直接在项目目录继续，不再弹恢复卡片 |
| **会话面板分支徽章** | 会话面板"环境"区常驻显示当前分支——工作树内显示绑定工作树的，其他位置显示检出的；出现官方"状态已停止更新"横幅时自动重连面板更新流 |
| **多仓库工作区** | 会话开在"装着多个独立 git 仓库的父目录"时，徽章变身为子仓库切换菜单（自动跟随 / 锁定 / 重扫），变更标签页跟随所选仓库，不改 agent 真实工作目录 |

绑定后面板的表现与官方一致：工作区行显示分支角标、变更标签页把该工作树作为会话的检出、本地变更以其**基准提交**为对比基准（无需代码托管远端）、目录被删后出现恢复卡片。

## 🚀 安装

### CLI 一键安装

```bash
dsh plugin --profile web add dsh-git-log-worktree
```

### 复制给 AI 安装

> [!TIP]
> **懒人一键装**：把下面代码块整段复制、粘贴给你的 DSH AI 助手，它会帮你装好 👇

```text
为我的 DeepSeek Harness 安装插件 dsh-git-log-worktree ——
「变更请求与工作树」面板增强：对话中途绑定工作树、目录跟随历史、文件树折叠按钮、
智能解除、会话面板分支徽章、多仓库工作区切换。
GitHub 仓库：https://github.com/heartacker/dsh-git-log-worktree
包名：dsh-git-log-worktree
请执行：dsh plugin --profile web add dsh-git-log-worktree
  或：install_bundle github:heartacker/dsh-git-log-worktree（GitHub 直装）
  或：dsh plugin install file:<仓库本地路径>           （从本地 clone 安装）
```

### 其他方式

- **GitHub 直装**：`install_bundle github:heartacker/dsh-git-log-worktree`（无构建步骤，源码即产物）
- **本地路径**：`git clone https://github.com/heartacker/dsh-git-log-worktree.git` 后执行 `dsh plugin install file:<clone 路径>`

安装后保持官方「变更请求与工作树」（Change requests & worktrees）组合包**启用**——本插件只禁用其中的 `forge-panel` 行并以自己的行替换它，`worktree`、`tool-worktree`、`forge`、`forge-github`、`forge-session` 仍从官方包加载。

安装或移除后**刷新一次页面**（F5）让新的客户端模块随启动图加载。

> [!TIP]
> 开源靠爱发电，也可以靠投喂 —— 一点 token、一杯咖啡，都会变成下一行代码。

| ⚡ 买点 token · 让 AI 写得更 6 | ☕ 请喝杯咖啡 · 给作者提提神 |
| :---: | :---: |
| ![微信收款码 · 给 AI 买 token](docs/sponsor-wechat.png) | ![支付宝收款码 · 请作者喝咖啡](docs/sponsor-alipay.png) |
| 微信扫一扫 | 支付宝扫一扫 |

## ✨ 功能速览

一张图看懂六件套：

```mermaid
flowchart TB
    subgraph BIND["🔗 绑定与跟随 · 官方只认首条消息前的复选框"]
        direction LR
        A1["对话中途 create_worktree"] --> A2["立即关联面板<br/>分支角标 · 基准提交对比 · 恢复流程"]
        A3["cd 进历史工作树"] --> A4["面板自动重绑该工作树<br/>离开时回到最新创建的"]
    end
    subgraph RELEASE["🧹 智能解除 · git worktree remove = 完工"]
        direction LR
        R1["注册消失 / 分支已删"] --> R2["下一条消息直接在项目目录继续<br/>不再弹恢复卡片"]
        R3["目录被外部误删"] --> R4["保留官方恢复卡片"]
    end
    subgraph PANEL["🪟 面板增强"]
        P1["文件树：全部折叠 / 全部展开"]
    end
    subgraph CHIP["🏷️ 会话面板徽章 · 永远显示"]
        direction LR
        C1["工作树内<br/>分支 @ 基准提交"] --- C2["普通检出<br/>当前分支"] --- C3["多仓库父目录<br/>子仓库切换菜单"]
    end
    BIND --> PANEL
    RELEASE --> PANEL
    CHIP --> PANEL
```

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

### 5. 会话面板的分支徽章

会话面板的"环境"区（项目目录 · 检出 · 连接 那一组行）常驻一枚紧凑徽章，**永远显示**：会话处于绑定工作树内时显示**分支 @ 基准提交**；在其他 git 检出里显示**当前分支**（链接工作树带 `· worktree` 标记，游离头显示"未在分支上"）；**不在 git 仓库内时提示"当前目录不是 Git 仓库"**。悬停显示完整路径；创建中/恢复中（有自己的卡片）时隐藏。右键徽章复制当前分支。多仓库父目录下的形态见下节。

### 6. 多仓库工作区（一个父目录，多个仓库）

会话开在一个**装着多个独立 git 仓库的父目录**（父目录自身不在 git 仓库内）时，面板与徽章切换到多仓库形态：

- **自动跟随**（默认开）：变更标签页跟随会话**最近操作**的子仓库——工具调用/结果里出现的仓库路径或名称都会被识别；
- **徽章 = 切换菜单**：徽章显示 `子仓库 · 分支 ▾`，左键弹出菜单——仓库清单（分支、最近活跃时间）、**自动跟随**开关、↻ 重扫、变更面板入口；点击某个仓库即切换并**锁定**（关闭自动跟随，直到重新打开）；
- **右键**复制当前分支的行为不变；
- 只切换面板显示的目标，**不改 agent 的真实工作目录**；
- 发现规则：向下扫 2 层、跳过 `node_modules` 与隐藏目录等、分支直读 `.git/HEAD`（不拉子进程）、清单缓存 5 秒（↻ 强制重扫）；
- 会话 `cd` 进某个子仓库后，面板直接跟随该仓库。

```mermaid
flowchart LR
    root["父目录<br/>cwd 不在任何 git 仓库内"] --> chip["徽章：子仓库 · 分支 ▾"]
    chip -->|"左键"| menu["菜单：仓库清单<br/>自动跟随 · ↻ 重扫"]
    menu -->|"点击仓库"| pin["锁定该仓库<br/>变更标签页跟随"]
    menu -->|"开自动跟随"| auto["跟随最近操作的仓库"]
    pin -->|"重新开启自动跟随"| auto
```

## ⚙️ 配置

无独立配置项。面板的 Config（git 超时、分支数上限等）沿用官方 `forge-panel` 的模式与默认值，可在插件页 `dsh-git-log-worktree` 行上调整。

## 已知限制

- 中途绑定没有基准**分支名**（服务记录只带基准提交），悬停提示显示提交号而非分支名。
- 每会话一个绑定：按当前目录所在的工作树，否则最新创建的；其他历史工作树以普通 git 工作树存在。
- 多仓库识别基于工具事件里的路径/名称匹配与磁盘扫描（深度 2 层、5 秒缓存）：名字很短的仓库偶尔会被误命中，用菜单里的**锁定 / 自动跟随**开关即可纠正。
- 客户端增强在宿主启动时从本机官方构建**在内存中组合**：模块 id 锚点失配会大声失败，UI 锚点失配只降级告警、面板保活。升级 DSH 后跑一次 `node scripts/regenerate-client.mjs` 即可验证（见开发者指南）。

## 开发者指南

### 目录结构

```
dsh-git-log-worktree/
├── index.js           宿主半：Loader 动态导入官方包、替换面板行、运行时组合客户端包、/repos 路由、智能解除
├── relax.js           投影规则（纯函数）：中途绑定 + 目录跟随 + 历史记录
├── multi-repo.js      多仓库发现与跟踪（纯 Node，零 DSH 依赖）
├── client-patch.js    客户端组合器（纯函数）：模块 id 重打 + 折叠按钮 + 分支徽章注入
├── client.js          运行时组合的客户端入口存根（包内不携带官方衍生副本）
├── cordis.patch.yml   行补丁：禁用 forge-panel，插入 dsh-git-log-worktree 行
├── locale/            插件页标题与描述（zh / en）
├── docs/DETAIL*.md    插件详情页文档（双语）
└── icon.svg           插件图标
```

宿主半**不能静态 import `@deepseek-ai/*`**（Node 会从本包目录解析而失败），因此通过运行中 Loader 的 `internal.import` 以安装目录为锚解析——这也保证拿到与运行时相同的模块实例（同一个 `Service.init` symbol）。

### 投影替换的工作方式

面板服务初始化时向 `sessionProjections` 注册 `forgeWorktree` 投影。本插件在注册瞬间把定义替换为放宽版（`relax.js`）：

- `stateVersion` 比官方高 2（v6 曾发布过一版无历史的规则，加 `history` 字段需再抬一次），安装后既有会话自动重折叠、移除后折回官方语义；
- `stateSchema` 显式扩展 `history` 字段（官方是 `.strict()` 模式，必须显式扩展）；
- 折叠规则：首条消息前的复选框流程**原样**走官方规则；`step/start` 之后的 `plugin:worktree/created` 记录也绑定（取最新）；此后每次目录变更，绑定重选为"包含当前目录的那一个，否则最新"。

行激活还容忍装载器的换行竞态：官方行的投影注册可能尚未释放，新行就已激活，因此 init 带退避重试（投影注册是官方 init 的第一个操作，整段重试是干净的）。

### 运行时客户端组合

包里的 `client.js` 只是一个空存根——真正的客户端模块在**宿主半装载时**组合：

1. `index.js` 读取本机安装的 `@deepseek-ai/dsh-experimental-client-ui-forge/lib/client.js`；
2. `client-patch.js`（纯函数）在内存里完成三件事：剥掉 sourceMap 指针、把模块 id 重打为本包名（必须恰好命中一次，否则大声失败）、把两个 UI 增强**文本拼接**进去——折叠按钮注入 `ChangedFiles`，分支徽章组件（`scripts/bar-component.mjs`）注入 `WorktreeProgress` 之前并注册会话头槽位；
3. 组合产物以内容 sha1 为 rev 写入 `clientModules` 模块表（拦截 `reconcilePackage` 直到卸载），浏览器经 `plugins/??<包名>/client.js&rev=<rev>` 取包，无 mtime 依赖。

两个 UI 增强的锚点失配**只降级**：宿主日志出现 `dsh-git-log-worktree:` 前缀的告警，折叠按钮或徽章缺席，面板本体照常工作。DSH 升级改变面板包结构时，最多丢增强、不会丢面板；模块 id 锚点失配才会让装载大声失败（用下节的脚本验证）。

### 测试

```sh
npm test
```

运行完整测试套件：宿主与脚本语法检查，加四个单元测试套件——`scripts/test-bar.mjs`（徽章组件的渲染状态、交互与 `useSyncExternalStore` 引用稳定性契约——新对象选择器曾把 React 打进无限重渲染、拖崩输入区，这类 bug 会被测试拦下）、`scripts/test-relax.mjs`（投影折叠规则：官方流程保留、中途绑定、目录跟随、去重、大小写）、`scripts/test-client-patch.mjs`（组合与降级、模块表拦截与恢复）、`scripts/test-multi-repo.mjs`（多仓库发现、事件匹配、锁定与自动跟随）。

### DSH 升级后的验证

运行时组合让升级**自适应**：新装的官方面板构建会在下次宿主启动时被重新组合，无需手工再生成 `client.js`。要确认新版本上锚点仍然恰好命中，用自带 Electron node 跑一次严格验证（只读，不写任何文件）：

```powershell
$env:DSH_INSTALL_DIR = "<安装目录>\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh"
$env:ELECTRON_RUN_AS_NODE = "1"
& "<安装目录>\DeepSeek Harness.exe" scripts/regenerate-client.mjs
# verified strict client composition ... applied={"treeButtons":true,"branchChip":true}
```

`--out <路径>` 可把组合产物写到别处检查。任何锚点失配都会让脚本大声中止，而不是写出坏包。升级后的完整动作：装新版 DSH → 跑一次上面的验证 → 刷新页面。

### 开发备注（热更新）

> [!WARNING]
> 客户端增强在**宿主半装载时**组合进内存，不是文件产物：改了 `client-patch.js`、
> `scripts/bar-component.mjs`、`multi-repo.js` 或 `index.js` 之后，需要让行重载
> （touch profile 的 `cordis.patch.yml`，或重新安装后重启宿主）才会重新组合；
> 只刷新页面不会重跑宿主半。

### 发布

1. 在 `package.json` 补上 `repository`、`author`；
2. 更新 `version`，提交 git；
3. `npm publish`——提交前确认 `registry.npmjs.org/dsh-git-log-worktree` 的 `dist-tags.latest` 是你的版本且 tarball 能下载（新包名可能先出现 `0.0.0-stage` 占位）；
4. 向 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 提交 PR：新增 `data/plugins/<owner>__dsh-git-log-worktree.yml`（分类 `git`）。合并后目录的 npm 包与 CDN 索引自动更新。

> **许可注意**：本包**不分发**官方面板构建的衍生副本——客户端增强在每台机器上从用户自行安装的 MIT 官方包在内存中组合，`client.js` 只是空存根。发布前仍建议核对当时安装的 `@deepseek-ai/dsh-experimental-client-ui-forge` 的 `license` 字段。

### 截图（市场详情页）

在 `assets/` 下放 1–8 张图，并在 `package.json` 旁加 `screenshots.json`：

```json
["assets/screenshot-1.png", "assets/screenshot-2.png"]
```

建议拍：① 变更标签页拉宽后树栏 + 折叠按钮，② 对话中途 `create_worktree` 后会话行的分支角标，③ 多仓库父目录下徽章的子仓库切换菜单，④ 工作树缺失时的恢复卡片。市场卡片图标需要位图（`png/jpg/webp`，约 96px 方形）；**不收 SVG**——不提供则回退到你的 GitHub 头像。

### 回滚

```powershell
dsh plugin remove dsh-git-log-worktree
```

官方 `forge-panel` 行自动恢复，所有会话按官方规则重新折叠。

## 版本

变更记录见 [CHANGELOG.md](CHANGELOG.md)。

---

## 版本兼容

本插件有意紧跟 DSH 的发布线，做法分两层：

- **`engines.dsh` 是硬门槛**。宿主半继承官方面板控制器、经运行中的
  Loader 解析官方包，API 断裂必须在激活时大声失败（拒绝装载），
  而不是半死不活地挂载。范围只覆盖验证过的版本
  （`>=0.3.0-rc.1 <0.4.0-0`）；放宽范围去"横跨"一次 API 断裂不叫
  兼容，那是一场等着发生的崩溃。
- **客户端半按构建形状分代**。`composeClientBundle` 读取当前安装的
  官方构建，拼接点按已知构建形状从新到旧逐一尝试（0.3.0 会话面板、
  0.2.x 会话头部）；遇到未知形状时该增强降级并给出警告，面板本身
  照常工作。
- **每次升级先验证再发布**：`npm test` 之外，`scripts/regenerate-client.mjs`
  以严格模式对已安装版本的 `client.js` 跑组合器，任何锚点不再唯一
  命中都会失败。

DSH 升级后跑这两条即可：严格验证绿了，插件原样跟随新版本；红了，
失败信息直接点名是哪个锚点的官方形状变了——也就是要迁移的那一处。
