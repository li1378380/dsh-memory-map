# dsh-memory-map

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 用的**记忆库体检**：扫描 `~/.memory` 的页面与日志，统计类型、热度（salience）、休眠页（超过 90 天没翻开），并生成一张单文件 HTML 看板。只读（出错时只往 `~/.memory/memory-map-error.log` 记一行本地日志）。

## 先说人话

**这是给 AI 的记事本做体检。**

AI 帮你干活久了，会攒下一堆笔记——你叫什么、你爱吃什么、某个插件怎么装、哪次踩过什么坑。这些笔记放在 `~/.memory` 里，一页一个文件。

问题是：**攒到几十上百页之后，谁还记得里面有什么？**

这个工具就是干这个的：帮你数清楚有多少页、都是什么类型、哪些页很久没翻开了，再画成一张网页，双击就能看。

**它只读、只看、不删。** 觉得哪页该删，您自己动手。

## 为什么用它

记忆库这种东西，刚开始几页，用着用着就散成一堆。

- 攒了三个月，哪些页还很热、哪些早就没人翻，**心里没数**
- 想知道自己到底在记什么：是技能攒得多，还是关于人的记得多
- 想找一页很久没看的，又不知道从哪找起

`memory_map` 一次扫清楚，还能顺手生成一张**能双击打开**的看板。

> 注意它的定位：**这是体检，不是清理。** 它只告诉你现状，不删任何东西。

## 工具

### `memory_map`

扫描 `~/.memory` 下的 Markdown 页面，读取 frontmatter（`title` / `type` / `salience` / `last_access` / `summary`），统计后可选生成 HTML。

参数：

| 参数 | 说明 |
| --- | --- |
| `memoryDir` | 记忆目录，默认 `~/.memory` |
| `writeHtml` | 是否生成 `memory-map.html` 到记忆目录，默认 `false` |
| `output` | 指定 HTML 输出路径（优先于默认位置） |

返回：页面数、日志条数、按类型分布、salience 分布、休眠页列表（最多 20 条）、最近 12 条日志、HTML 路径。

**扫描范围**：`~/.memory` 下所有 `.md`，但跳过 `raw/`、`.git`、`node_modules` 和以 `.` 开头的目录；`log.md`、`index.md`、`MEMORY.md`、`SOUL.md`、`BOOTSTRAP.md` 这几个元文件不算“页面”，单独处理。

## 怎么读这份报告

**salience 热度**——这是你自己给页面标的温度，不是工具算的：

| 值 | 含义 |
| --- | --- |
| 1 | 热：每次启动都要加载（身份、当前项目、关键偏好） |
| 2 | 温：需要时再翻 |
| 3 | 冷：长期不动的历史 |

**休眠页**——`salience ≥ 2` 且超过 90 天没翻开过的页面。

**“休眠”不等于“该删”。** 一页九十天没翻，可能是它没用了，也可能因为它太熟了——像“我是谁”这种页，本来就不需要反复读，但它最要紧。所以这张表是**提醒你想起**，不是叫你动手。

**最近日志**——`log.md` 里最后 12 条时间线，按时间倒序。

## 示例

```text
memory_map(writeHtml=true)
```

返回一份统计，同时生成 `~/.memory/memory-map.html`，双击就能在浏览器打开：四张总览卡片、类型表、热度条、休眠页清单、最近日志。深色主题、零依赖、单文件，拷走也能看。

只想看数字不写文件：

```text
memory_map()
```

## 安装

```bash
dsh plugin add github:li1378380/dsh-memory-map
```

或本地 link：

```bash
dsh plugin --profile <profile> add link:/path/to/dsh-memory-map
```

装好后把 `dsh-memory-map` 加进 profile `package.json` 的 `dsh.profile.bundles`，改一下 `cordis.patch.yml` 触发热加载。

## 安全说明

- **只读**：不改、不删、不移动任何记忆文件
- **本地错误日志**：运行出错时只往 `~/.memory/memory-map-error.log` 追加时间与堆栈，不联网、不上传；写不进去也不影响主流程
- **不联网**：全部在本地完成，不上传任何内容
- **零依赖**：只用 Node 内置模块

## 遇到问题怎么办

**先说一句：这个插件只读，不会弄坏你的文件。** 出问题时不用紧张，也不用先卸载。

### 报给我

打开 [Issues](https://github.com/li1378380/dsh-memory-map/issues) 新建一个，仓库里已经备好模板，照着填就行。

- **中文写就行**，不用翻英文
- **不用懂技术**，把你看到的原样贴过来
- **写不全也没关系**，能写多少写多少

### 写什么最有用

| 好写的内容 | 例子 |
|---|---|
| 报错那串字 | 整段复制过来，别截图（方便搜索） |
| 你当时在做什么 | "刚装好第一次用" / "记忆库加到 60 页之后" |
| 系统与版本 | 不知道也没关系 |

### 什么情况值得报

- 运行了但报错
- 生成的网页打不开、白屏、少东西
- 数字明显不对（比如页数是 0，但你明明有一堆页面）
- 装了以后别的插件出问题

**不确定算不算问题也可以报**——多问一句总比闷着强。

## 相关插件

- [dsh-file-tools](https://github.com/li1378380/dsh-file-tools) — 文件工具箱：全文搜索、目录空间报告、重复文件查找
- [dsh-memory-tools](https://github.com/li1378380/dsh-memory-tools) — 记忆库自助工具（`memory_status` / `memory_backup` / `memory_lint`）

## AI 生成声明

本插件由 DSH agent 编写，经本地测试后使用；测试见 `scripts/test.mjs`，结构自检见 `scripts/selfcheck.mjs`。
