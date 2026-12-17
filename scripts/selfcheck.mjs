import { existsSync, readFileSync } from "node:fs";

const required = [
  "package.json",
  "cordis.patch.yml",
  "lib/index.mjs",
  "lib/core.mjs",
  "README.md",
  "LICENSE",
  "CHANGELOG.md",
];

let failures = 0;
function check(name, cond) {
  if (cond) console.log(`ok   ${name}`);
  else {
    failures += 1;
    console.error(`FAIL ${name}`);
  }
}

for (const f of required) check(`file ${f}`, existsSync(f));

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
check("name is dsh-memory-map", pkg.name === "dsh-memory-map");
check("version semver", /^\d+\.\d+\.\d+/.test(pkg.version));
check("license MIT", pkg.license === "MIT");
check("type module", pkg.type === "module");
check("main file exists", existsSync(pkg.main.replace(/^\.\//, "")));
check("files includes lib", Array.isArray(pkg.files) && pkg.files.includes("lib"));
check("files includes cordis.patch.yml", pkg.files?.includes("cordis.patch.yml"));
check("files includes LICENSE", pkg.files?.includes("LICENSE"));
check("dsh.bundle.patch", pkg.dsh?.bundle?.patch === "./cordis.patch.yml");
check("keywords >= 3", Array.isArray(pkg.keywords) && pkg.keywords.length >= 3);
check("engines.dsh declared", typeof pkg.engines?.dsh === "string" && pkg.engines.dsh.length > 0);
check("peer dsh-tools declared", typeof pkg.peerDependencies?.["@deepseek-ai/dsh-tools"] === "string");
check("homepage set", typeof pkg.homepage === "string" && pkg.homepage.includes("github.com"));
check("repository set", typeof pkg.repository?.url === "string");
check("description 无「冷页面」", !pkg.description.includes("冷页面"));

const index = readFileSync("lib/index.mjs", "utf8");
check("apply exported", /export function apply\(ctx/.test(index));
check("defineTool used", /defineTool/.test(index));
check("tool memory_map registered", index.includes('"memory_map"') || index.includes("'memory_map'"));
check("has try/catch", index.includes("try {") && index.includes("catch"));

const core = readFileSync("lib/core.mjs", "utf8");
check("scanMemory exported", /export function scanMemory/.test(core));
check("renderHtml exported", /export function renderHtml/.test(core));
check("logError exported", /export function logError/.test(core));
check("HTML 转义函数存在", /const esc = /.test(core));
check("无「冷页面」残留", !core.includes("冷页面"));
check("休眠页文案存在", core.includes("休眠"));
check("BOM 兼容", core.includes("uFEFF"));

const readme = readFileSync("README.md", "utf8");
check("README has 安装", readme.includes("## 安装"));
check("README has 工具", readme.includes("## 工具"));
check("README has 示例", readme.includes("## 示例"));
check("README has AI 声明", readme.includes("AI 生成声明"));
check("README length > 2000", readme.length > 2000);

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nall checks passed");
