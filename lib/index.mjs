import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { logError, renderHtml, scanMemory } from "./core.mjs";

export const name = "dsh-memory-map";
export const inject = ["tools"];

const RENDER = (_args, value) => [{ type: "text", text: JSON.stringify(value, null, 2) }];
const defaultMemoryDir = () => join(process.env.USERPROFILE || process.env.HOME || homedir() || ".", ".memory");

export function apply(ctx) {
  try {
    ctx.tools.register(
      defineTool({
        name: "memory_map",
        description:
          "Scan the long-term memory library (~/.memory): page count, types, salience distribution, dormant pages (>90 days without access) and recent log entries. Dormant means long-unopened, not worthless. Optionally writes a self-contained HTML dashboard. Read-only scan; if an error occurs it only appends a local line to ~/.memory/memory-map-error.log (never uploads).",
        parameters: {
          memoryDir: {
            type: "string",
            description: "Memory directory. Default: ~/.memory.",
          },
          writeHtml: {
            type: "boolean",
            description: "Write memory-map.html into memoryDir (default false).",
          },
          output: {
            type: "string",
            description: "Optional absolute HTML output path (overrides memoryDir/memory-map.html).",
          },
        },
        output: { schema: { type: "json" }, render: RENDER },
        async execute(args) {
          const memoryDir = args.memoryDir || defaultMemoryDir();
          try {
            const data = scanMemory({ memoryDir });
            if (!data.ok) return data;

            let htmlPath = null;
            if (args.writeHtml || args.output) {
              htmlPath = args.output || join(memoryDir, "memory-map.html");
              writeFileSync(htmlPath, renderHtml(data), "utf8");
            }

            return {
              ok: true,
              memoryDir,
              pages: data.pages,
              logEntries: data.logEntries,
              byType: data.byType,
              bySalience: data.bySalience,
              dormantCount: data.dormant.length,
              dormant: data.dormant.slice(0, 20),
              recentLog: data.recentLog,
              htmlPath,
            };
          } catch (error) {
            const errorLog = logError(memoryDir, "memory_map", error);
            return {
              ok: false,
              error: error instanceof Error ? error.message : String(error),
              errorLog,
            };
          }
        },
      }),
    );
  } catch (error) {
    logError(defaultMemoryDir(), "apply", error);
    throw error;
  }
}
