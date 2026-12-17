import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative } from "node:path";

const SKIP = new Set(["raw", ".git", "node_modules"]);
const ERROR_LOG = "memory-map-error.log";

/**
 * 把异常追加到本地错误日志（默认 ~/.memory/memory-map-error.log）。
 * 只写本地文件、不联网；写失败也不抛错，永远不影响主流程。
 * 返回写入的文件路径；写失败返回 null。
 */
export function logError(memoryDir, where, error) {
  try {
    const dir = memoryDir || join(homedir(), ".memory");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, ERROR_LOG);
    const detail = error && error.stack ? error.stack : String(error);
    appendFileSync(file, `[${new Date().toISOString()}] ${where}: ${detail}\n`, "utf8");
    return file;
  } catch {
    return null;
  }
}

function walk(dir, out = [], base = dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (SKIP.has(entry.name) || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out, base);
    else if (entry.isFile() && entry.name.endsWith(".md")) out.push({ full, rel: relative(base, full) });
  }
  return out;
}

export function parseFrontmatter(text) {
  const m = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, raw] = kv;
    let value = raw.trim();
    if (value.startsWith("[") && value.endsWith("]")) {
      value = value.slice(1, -1).split(",").map((s) => s.trim()).filter(Boolean);
    } else if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

export function parseLog(logText) {
  const entries = [];
  const re = /^##\s+\[(\d{4}-\d{2}-\d{2})\]\s*([^|]+)\|\s*(.+)$/gm;
  let m;
  while ((m = re.exec(logText))) {
    entries.push({ date: m[1], kind: m[2].trim(), title: m[3].trim() });
  }
  return entries;
}

function daysSince(dateStr, now) {
  if (!dateStr) return null;
  // 纯日期（YYYY-MM-DD）按 UTC 零点解析，避免本地时区造成的 ±1 天偏差
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  const t = m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : Date.parse(dateStr);
  if (Number.isNaN(t)) return null;
  return Math.floor((now - t) / 86400000);
}

/**
 * 扫描记忆库：页面 frontmatter + log.md 时间线。
 */
export function scanMemory({ memoryDir, now = Date.now() } = {}) {
  if (!memoryDir || !existsSync(memoryDir)) {
    return { ok: false, error: `记忆目录不存在：${memoryDir ?? "(空)"}` };
  }
  const files = walk(memoryDir);
  const pages = [];
  for (const f of files) {
    if (f.rel === "log.md" || f.rel === "index.md" || f.rel === "MEMORY.md" || f.rel === "SOUL.md" || f.rel === "BOOTSTRAP.md") continue;
    let text = "";
    try {
      text = readFileSync(f.full, "utf8");
    } catch {
      continue;
    }
    const fm = parseFrontmatter(text);
    const salience = fm.salience != null ? Number(fm.salience) : null;
    pages.push({
      path: f.rel,
      title: fm.title || f.rel.replace(/\.md$/, ""),
      type: fm.type || "(未分类)",
      salience: Number.isFinite(salience) ? salience : null,
      lastAccess: fm.last_access || null,
      summary: fm.summary || "",
      daysOld: fm.last_access ? daysSince(fm.last_access, now) : null,
    });
  }

  let logEntries = [];
  const logPath = join(memoryDir, "log.md");
  if (existsSync(logPath)) {
    try {
      logEntries = parseLog(readFileSync(logPath, "utf8"));
    } catch {
      logEntries = [];
    }
  }

  const byType = {};
  const bySalience = { 1: 0, 2: 0, 3: 0, unknown: 0 };
  for (const p of pages) {
    byType[p.type] = (byType[p.type] ?? 0) + 1;
    if (p.salience === 1 || p.salience === 2 || p.salience === 3) bySalience[p.salience] += 1;
    else bySalience.unknown += 1;
  }

  const dormant = pages
    .filter((p) => (p.salience !== null && p.salience >= 2 && p.daysOld !== null && p.daysOld > 90))
    .sort((a, b) => (b.daysOld ?? 0) - (a.daysOld ?? 0));

  const recentLog = logEntries.slice().reverse().slice(0, 12);

  return {
    ok: true,
    memoryDir,
    pages: pages.length,
    logEntries: logEntries.length,
    byType,
    bySalience,
    dormant,
    recentLog,
    pageList: pages.sort((a, b) => (b.daysOld ?? 0) - (a.daysOld ?? 0)),
  };
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** 生成单文件 HTML 看板。 */
export function renderHtml(data, { generatedAt = new Date().toISOString() } = {}) {
  const typeRows = Object.entries(data.byType)
    .sort((a, b) => b[1] - a[1])
    .map(([t, n]) => `<tr><td>${esc(t)}</td><td class="num">${n}</td></tr>`)
    .join("");
  const salRows = [1, 2, 3].map((s) => {
    const n = data.bySalience[s] ?? 0;
    const pct = data.pages ? Math.round((n / data.pages) * 100) : 0;
    return `<div class="bar"><span>salience ${s}</span><div class="track"><div class="fill s${s}" style="width:${pct}%"></div></div><b>${n}</b></div>`;
  }).join("");
  const dormantRows = data.dormant.length
    ? data.dormant.map((p) => `<li><code>${esc(p.path)}</code> — ${esc(p.title)}（${esc(p.lastAccess)}，${p.daysOld} 天没翻开）</li>`).join("")
    : "<li>没有休眠的页面，每页都还热着。</li>";
  const logRows = data.recentLog
    .map((e) => `<li><b>${esc(e.date)}</b> · ${esc(e.kind)} — ${esc(e.title)}</li>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>记忆库地图</title>
<style>
  :root{color-scheme:dark;--bg:#0f1626;--card:#18233a;--ink:#e8eefc;--muted:#8b9bb8;--line:#26344f;--accent:#5b8cff}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font-family:"Microsoft YaHei UI","Segoe UI",system-ui,sans-serif;line-height:1.6}
  .wrap{max-width:1100px;margin:0 auto;padding:28px 20px 60px}
  h1{font-size:24px;margin:0 0 4px}
  .sub{color:var(--muted);font-size:13px;margin-bottom:22px}
  .hint{color:var(--muted);font-size:12.5px;margin:-4px 0 10px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin-bottom:20px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px}
  .big{font-size:30px;font-weight:700;color:var(--accent)}
  .label{color:var(--muted);font-size:12.5px}
  h2{font-size:15px;margin:24px 0 10px;color:var(--ink)}
  table{width:100%;border-collapse:collapse;font-size:13.5px}
  td{padding:6px 8px;border-bottom:1px solid var(--line)}
  .num{text-align:right;color:var(--accent);font-weight:600}
  .bar{display:flex;align-items:center;gap:10px;margin:8px 0;font-size:13px}
  .bar span{width:86px;color:var(--muted)}
  .track{flex:1;height:10px;background:#0c1424;border-radius:6px;overflow:hidden}
  .fill{height:100%;border-radius:6px}
  .s1{background:#4ade80}.s2{background:#5b8cff}.s3{background:#a78bfa}
  ul{margin:0;padding-left:20px;font-size:13.5px}
  li{margin:5px 0;color:var(--ink)}
  code{background:#0c1424;border:1px solid var(--line);border-radius:6px;padding:1px 5px;font-size:12px;color:#9ec1ff}
  .foot{margin-top:28px;color:var(--muted);font-size:12px}
</style>
</head>
<body>
<div class="wrap">
  <h1>记忆库地图</h1>
  <div class="sub">生成于 ${esc(generatedAt)} · ${esc(data.memoryDir)}</div>
  <div class="grid">
    <div class="card"><div class="big">${data.pages}</div><div class="label">记忆页面</div></div>
    <div class="card"><div class="big">${data.logEntries}</div><div class="label">日志条目</div></div>
    <div class="card"><div class="big">${data.dormant.length}</div><div class="label">休眠页（>90 天没翻开）</div></div>
    <div class="card"><div class="big">${data.byType && Object.keys(data.byType).length}</div><div class="label">页面类型</div></div>
  </div>

  <h2>按类型分布</h2>
  <table>${typeRows || "<tr><td>暂无页面</td><td></td></tr>"}</table>

  <h2>salience 热度</h2>
  ${salRows}
  ${data.bySalience.unknown ? `<p class="hint">另有 ${data.bySalience.unknown} 页没写 salience，不计入上面三条。</p>` : ""}

  <h2>很久没翻开的页面</h2>
  <p class="hint">不是该删的页——是你很久没想起来的页。重要的东西，常常正因为太熟才不需要翻。</p>
  <ul>${dormantRows}</ul>

  <h2>最近日志</h2>
  <ul>${logRows || "<li>暂无日志</li>"}</ul>

  <div class="foot">由 dsh-memory-map 生成 · 只读快照，重新运行即可刷新</div>
</div>
</body>
</html>`;
}
