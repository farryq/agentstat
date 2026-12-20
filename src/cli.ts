import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { formatAgentStatMarkdown, formatAgentStatText, scanAgentRepo } from "./scan.js";

function usage(): string {
  return [
    "agentstat — Zero-dependency AI Agent repository inventory & readiness scorecard",
    "",
    "Usage:",
    "  agentstat [dir] [options]",
    "",
    "Options:",
    "  --min-score <0-100>            Fail if readiness score is below threshold",
    "  --format <text|json|markdown>  Output format (default: text)",
    "  --out <file>                   Write output to file instead of stdout",
    "  --ci                           Exit 1 on score gate failure",
    "  -h, --help                     Show this help",
  ].join("\n");
}

function main(): void {
  const args = process.argv.slice(2);
  let target = ".";
  let minScore: number | undefined;
  let format: "text" | "json" | "markdown" = "text";
  let outPath: string | undefined;
  let ci = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-h" || a === "--help") {
      console.log(usage());
      return;
    } else if (a === "--ci") {
      ci = true;
    } else if (a === "--min-score") {
      const n = Number(args[++i]);
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error("Invalid --min-score (0-100)");
      minScore = n;
    } else if (a === "--format") {
      const f = args[++i];
      if (f !== "text" && f !== "json" && f !== "markdown") {
        throw new Error(`Unsupported --format: ${f ?? "(missing)"}`);
      }
      format = f;
    } else if (a === "--out") {
      outPath = args[++i];
    } else if (a.startsWith("-")) {
      throw new Error(`Unknown flag: ${a}`);
    } else {
      target = a;
    }
  }

  const inv = scanAgentRepo(resolve(target), { minScore });
  const output =
    format === "json"
      ? JSON.stringify(inv, null, 2)
      : format === "markdown"
        ? formatAgentStatMarkdown(inv)
        : formatAgentStatText(inv);

  if (outPath) {
    writeFileSync(outPath, output + "\n", "utf8");
  } else {
    console.log(output);
  }

  if (ci && inv.violations.length > 0) {
    process.exit(1);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
