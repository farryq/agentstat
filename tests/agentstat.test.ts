import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatAgentStatMarkdown, formatAgentStatText, scanAgentRepo } from "../src/index.js";

describe("agentstat", () => {
  it("counts full AI Agent inventory and computes Grade A readiness score", () => {
    const dir = mkdtempSync(join(tmpdir(), "agentstat-test-"));
    try {
      mkdirSync(join(dir, "skills", "deploy"), { recursive: true });
      mkdirSync(join(dir, "prompts"), { recursive: true });
      mkdirSync(join(dir, "evals"), { recursive: true });

      writeFileSync(join(dir, "CLAUDE.md"), "# Agent Rules\nBe concise.");
      writeFileSync(join(dir, "skills", "deploy", "SKILL.md"), "---\nname: deploy\n---\n");
      writeFileSync(join(dir, "mcp.json"), JSON.stringify({ mcpServers: { gh: {}, fs: {} } }));
      writeFileSync(join(dir, "agent.json"), JSON.stringify({ name: "demo-agent", skills: [] }));
      writeFileSync(join(dir, "prompts", "system.md"), "You are a helpful assistant.");
      writeFileSync(join(dir, "evals", "core.jsonl"), '{"id":"1"}\n{"id":"2"}\n');

      const inv = scanAgentRepo(dir, { minScore: 90 });
      expect(inv.score).toBe(100);
      expect(inv.grade).toBe("A");
      expect(inv.mcpServerCount).toBe(2);
      expect(inv.evalRows).toBe(2);
      expect(inv.violations).toHaveLength(0);
      expect(formatAgentStatText(inv)).toContain("100/100 (Grade A)");
      expect(formatAgentStatMarkdown(inv)).toContain("### agentstat Inventory");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
