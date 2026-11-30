# dsh-memory-map

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 用的**记忆库地图**：扫描 `~/.memory` 的页面与日志，统计类型、热度（salience）、冷页面（超过 90 天没访问），并生成一张单文件 HTML 看板。只读。

## 为什么用它

记忆库越用越大，页面散了就不好管：哪些是热的、哪些该复习、最近记了什么——`memory_map` 一次扫清楚，还能生成一张能双击打开的看板。

## 工具

### `memory_map`

参数：

| 参数 | 说明 |
| --- | --- |
| `memoryDir` | 记忆目录，默认 `~/.memory` |
| `writeHtml` | 是否生成 `memory-map.html` 到记忆目录，默认 `false` |
| `output` | 指定 HTML 输出路径（优先于默认位置） |

返回：页面数、日志条数、按类型分布、salience 分布、冷页面列表（最多 20 条）、最近 12 条日志、HTML 路径。

## 示例

```text
memory_map(writeHtml=true)
```

生成的 `~/.memory/memory-map.html` 可以双击在浏览器打开：总览卡片、类型表、热度条、冷页面清单、最近日志。

## 安装

```bash
dsh plugin add github:li1378380/dsh-memory-map
```

或本地 link：

```bash
dsh plugin --profile <profile> add link:/path/to/dsh-memory-map
```

装好后把 `dsh-memory-map` 加进 profile `package.json` 的 `dsh.profile.bundles`，改一下 `cordis.patch.yml` 触发热加载。

## AI 生成声明

本插件由 DSH agent 编写，经本地测试后使用；测试见 `scripts/test.mjs`。
