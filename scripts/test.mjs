import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const tmp = mkdtempSync(join(tmpdir(), "memory-map-"));
const mem = join(tmp, ".memory");
mkdirSync(join(mem, "user"), { recursive: true });
mkdirSync(join(mem, "projects"), { recursive: true });
mkdirSync(join(mem, "raw"), { recursive: true });

writeFileSync(join(mem, "SOUL.md"), "# SOUL\n");
writeFileSync(join(mem, "index.md"), "# Index\n");
writeFileSync(join(mem, "log.md"), [
  "# log",
  "",
  "## [2026-11-29] study | 第 5 章 if 语句",
  "- 练习通过",
  "",
  "## [2026-11-30] release | dsh-file-tools 0.2.2 发布",
  "- npm 上架",
].join("\n"));
writeFileSync(join(mem, "user", "profile.md"), [
  "---",
  "title: 用户资料",
  "type: user",
  "salience: 1",
  "last_access: 2026-11-30",
  "---",
  "",
  "内容",
].join("\n"));
writeFileSync(join(mem, "projects", "old.md"), [
  "---",
  "title: 旧项目",
  "type: project",
  "salience: 2",
  "last_access: 2026-06-01",
  "---",
  "",
  "旧内容",
].join("\n"));
writeFileSync(join(mem, "raw", "ignore.md"), "---\ntitle: raw\n---\n");

const core = await import(new URL("../lib/core.mjs", import.meta.url).href);

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log(`ok   ${name}`);
  else {
    failures += 1;
    console.error(`FAIL ${name}`, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400));
  }
}

const now = Date.parse("2026-11-30T12:00:00Z");
const scan = core.scanMemory({ memoryDir: mem, now });
check("扫描成功", scan.ok, scan);
check("页面数=2（跳过 SOUL/index/log/raw）", scan.pages === 2, scan.pages);
check("日志 2 条", scan.logEntries === 2, scan.logEntries);
check("类型统计", scan.byType.user === 1 && scan.byType.project === 1, scan.byType);
check("salience 分布", scan.bySalience[1] === 1 && scan.bySalience[2] === 1, scan.bySalience);
check("休眠页：旧项目", scan.dormant.length === 1 && scan.dormant[0].path.includes("old.md"), scan.dormant);

const html = core.renderHtml(scan);
check("HTML 含标题", html.includes("记忆库地图"), html.length);
check("HTML 含冷页面", html.includes("old.md"), "");
check("HTML 含日志", html.includes("dsh-file-tools 0.2.2"), "");

check("目录不存在报错", core.scanMemory({ memoryDir: join(tmp, "nope") }).ok === false);

const errDir = join(tmp, "errlog");
const errFile = core.logError(errDir, "memory_map", new Error("boom-test"));
check("错误日志路径", typeof errFile === "string" && errFile.endsWith("memory-map-error.log"), errFile);
check("错误日志文件存在", !!errFile && existsSync(errFile));
const errText = errFile && existsSync(errFile) ? readFileSync(errFile, "utf8") : "";
check("错误日志含位置与堆栈", errText.includes("memory_map") && errText.includes("boom-test"));

console.log(`\n${failures === 0 ? "ALL PASS" : `${failures} FAILED`}`);
rmSync(tmp, { recursive: true, force: true });
process.exitCode = failures === 0 ? 0 : 1;
