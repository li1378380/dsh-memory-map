# Changelog

## 0.1.1 - 2026-12-17

- 新增本地错误日志：工具执行或插件加载抛异常时，把时间、位置和堆栈追加到 `~/.memory/memory-map-error.log`（只写本地、不联网；写日志失败不影响主流程）。出问题时可把这段日志贴到 issue。
- `memory_map` 出错时返回值多带一个 `errorLog` 字段（日志路径；写失败时为 `null`）。
- 兼容性：`engines.dsh` 与 `peerDependencies["@deepseek-ai/dsh-tools"]` 放宽到 `>=0.2.2-rc.1 <0.4.0-0`，支持 DSH 0.3.x。
- 测试：新增错误日志用例；README 补充错误日志说明。

## 0.1.0 - 2026-12-03

- 首个版本：`memory_map` 记忆库体检。
  - 扫描 `~/.memory` 的 Markdown 页面，读取 frontmatter（title / type / salience / last_access / summary）。
  - 统计页面数、日志条数、按类型分布、salience 热度分布。
  - 找出**休眠页**（salience ≥ 2 且 over 90 天没翻开），只提示、不删除。
  - 可选生成单文件 HTML 看板（深色主题、零依赖、双击即看）。
- 兼容性：frontmatter 允许带 BOM；纯日期按 UTC 零点计算，避免时区造成的 ±1 天偏差。
- 测试：`node scripts/test.mjs`（8 项全过）；自检：`node scripts/selfcheck.mjs`。
