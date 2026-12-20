import { readdirSync, readFileSync } from "node:fs";
import { basename, extname, join, relative, sep } from "node:path";

export interface AgentInventory {
  root: string;
  contextFiles: string[];
  skills: string[];
  mcpConfigs: string[];
  mcpServerCount: number;
  a2aCards: string[];
  promptFiles: string[];
  evalFiles: string[];
  evalRows: number;
  totalAgentTokens: number;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  violations: string[];
}

const IGNORE_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  "__pycache__",
  ".venv",
]);

const CONTEXT_NAMES = new Set([
  "claude.md",
  "agents.md",
  ".cursorrules",
  ".windsurfrules",
  "copilot-instructions.md",
]);

const MCP_NAMES = new Set(["mcp.json", ".mcp.json", "claude_desktop_config.json"]);

function estTokens(text: string): number {
  return Math.max(0, Math.ceil(text.length / 4));
}

function countJsonlRows(content: string): number {
  let count = 0;
  for (const line of content.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    count++;
  }
  return count;
}

function countMcpServers(content: string): number {
  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    if (parsed.mcpServers && typeof parsed.mcpServers === "object" && !Array.isArray(parsed.mcpServers)) {
      return Object.keys(parsed.mcpServers).length;
    }
    if (parsed.servers && typeof parsed.servers === "object" && !Array.isArray(parsed.servers)) {
      return Object.keys(parsed.servers).length;
    }
  } catch {
    return 0;
  }
  return 0;
}

function scoreToGrade(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 40) return "D";
  return "F";
}

export function scanAgentRepo(rootDir: string, options: { minScore?: number } = {}): AgentInventory {
  const contextFiles: string[] = [];
  const skills: string[] = [];
  const mcpConfigs: string[] = [];
  let mcpServerCount = 0;
  const a2aCards: string[] = [];
  const promptFiles: string[] = [];
  const evalFiles: string[] = [];
  let evalRows = 0;
  let totalAgentTokens = 0;

  function walk(dir: string): void {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, item.name);
      if (item.isDirectory()) {
        if (!IGNORE_DIRS.has(item.name)) {
          walk(full);
        }
        continue;
      }
      if (!item.isFile()) continue;

      const rel = relative(rootDir, full).split(sep).join("/");
      const relLower = rel.toLowerCase();
      const nameLower = basename(item.name).toLowerCase();
      const ext = extname(item.name).toLowerCase();

      if (CONTEXT_NAMES.has(nameLower) || relLower.includes(".cursor/rules/") && ext === ".mdc") {
        const raw = readFileSync(full, "utf8");
        contextFiles.push(rel);
        totalAgentTokens += estTokens(raw);
      } else if (nameLower === "skill.md") {
        const raw = readFileSync(full, "utf8");
        skills.push(rel);
        totalAgentTokens += estTokens(raw);
      } else if (MCP_NAMES.has(nameLower)) {
        const raw = readFileSync(full, "utf8");
        mcpConfigs.push(rel);
        mcpServerCount += countMcpServers(raw);
        totalAgentTokens += estTokens(raw);
      } else if (nameLower === "agent.json") {
        const raw = readFileSync(full, "utf8");
        a2aCards.push(rel);
        totalAgentTokens += estTokens(raw);
      } else if (relLower.includes("prompts/") && (ext === ".md" || ext === ".prompt" || ext === ".txt")) {
        const raw = readFileSync(full, "utf8");
        promptFiles.push(rel);
        totalAgentTokens += estTokens(raw);
      } else if (ext === ".jsonl" && (relLower.includes("eval") || relLower.includes("bench") || relLower.includes("dataset"))) {
        const raw = readFileSync(full, "utf8");
        evalFiles.push(rel);
        evalRows += countJsonlRows(raw);
      }
    }
  }

  walk(rootDir);

  let score = 0;
  if (contextFiles.length > 0) score += 25;
  if (skills.length > 0) score += 15;
  if (mcpConfigs.length > 0) score += 20;
  if (promptFiles.length > 0) score += 15;
  if (evalFiles.length > 0) score += 20;
  if (a2aCards.length > 0) score += 5;

  const violations: string[] = [];
  if (options.minScore !== undefined && score < options.minScore) {
    violations.push(`Readiness score ${score}/100 is below --min-score ${options.minScore}`);
  }

  return {
    root: rootDir,
    contextFiles: contextFiles.sort(),
    skills: skills.sort(),
    mcpConfigs: mcpConfigs.sort(),
    mcpServerCount,
    a2aCards: a2aCards.sort(),
    promptFiles: promptFiles.sort(),
    evalFiles: evalFiles.sort(),
    evalRows,
    totalAgentTokens,
    score,
    grade: scoreToGrade(score),
    violations,
  };
}

export function formatAgentStatText(inv: AgentInventory): string {
  const lines: string[] = [];
  lines.push("agentstat — AI Agent Repository Inventory");
  lines.push("=========================================");
  lines.push(`Readiness Score: ${inv.score}/100 (Grade ${inv.grade})`);
  lines.push(`Agent Tokens:    ${inv.totalAgentTokens.toLocaleString()} est. tokens`);
  lines.push("");
  lines.push(`Context Files:   ${inv.contextFiles.length} (${inv.contextFiles.slice(0, 3).join(", ") || "none"})`);
  lines.push(`Skills (SKILL):  ${inv.skills.length}`);
  lines.push(`MCP Configs:     ${inv.mcpConfigs.length} (${inv.mcpServerCount} server(s))`);
  lines.push(`A2A Cards:       ${inv.a2aCards.length}`);
  lines.push(`Prompt Files:    ${inv.promptFiles.length}`);
  lines.push(`Eval Datasets:   ${inv.evalFiles.length} (${inv.evalRows} row(s))`);

  if (inv.violations.length > 0) {
    lines.push("");
    lines.push("FAILURES:");
    for (const v of inv.violations) {
      lines.push(`  ✗ ${v}`);
    }
  } else {
    lines.push("");
    lines.push("Status: PASS");
  }

  return lines.join("\n");
}

export function formatAgentStatMarkdown(inv: AgentInventory): string {
  const status = inv.violations.length === 0 ? "PASS" : "FAIL";
  const lines: string[] = [];
  lines.push(`### agentstat Inventory — **${inv.score}/100 (Grade ${inv.grade}) · ${status}**`);
  lines.push("");
  lines.push("| Asset | Count | Details |");
  lines.push("| --- | ---: | --- |");
  lines.push(`| Context / Rule Files | ${inv.contextFiles.length} | ${inv.contextFiles.slice(0, 3).map((f) => `\`${f}\``).join(", ") || "-"} |`);
  lines.push(`| \`SKILL.md\` Skills | ${inv.skills.length} | - |`);
  lines.push(`| MCP Configs | ${inv.mcpConfigs.length} | ${inv.mcpServerCount} server(s) |`);
  lines.push(`| A2A \`agent.json\` Cards | ${inv.a2aCards.length} | - |`);
  lines.push(`| Prompt Files | ${inv.promptFiles.length} | - |`);
  lines.push(`| Eval JSONL Datasets | ${inv.evalFiles.length} | ${inv.evalRows} row(s) |`);
  lines.push(`| **Total Agent Tokens** | **${inv.totalAgentTokens.toLocaleString()}** | est. context footprint |`);
  return lines.join("\n");
}
