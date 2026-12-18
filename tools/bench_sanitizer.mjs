#!/usr/bin/env node
/*
 * Sanitizer benchmark for thecircles planner honesty guard.
 *
 * Loads eval/sanitizer_bench.json, runs every draft through the production
 * sanitize() from src/ai-plan.ts, and reports:
 *   - % of adversarial drafts fully redacted (exact expected output)
 *   - breakdown by kind (price / phone) and format
 *   - clean-control pass rate (times, ISO dates, counts survive untouched)
 *   - every miss with its expected vs actual output
 *
 * Usage: node tools/bench_sanitizer.mjs [--json results.json]
 * Requires Node with native TypeScript type stripping (Node 22.6+ / 26).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { sanitize } from "../src/ai-plan.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATASET = resolve(ROOT, "eval", "sanitizer_bench.json");

function parseArgs(argv) {
  const args = { json: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--json") {
      args.json = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      console.log("usage: node tools/bench_sanitizer.mjs [--json results.json]");
      process.exit(0);
    }
  }
  return args;
}

function pct(part, whole) {
  return whole === 0 ? "0.0%" : `${((100 * part) / whole).toFixed(1)}%`;
}

function evaluate(dataset) {
  const drafts = dataset.drafts.map((row) => {
    const token = dataset.tokens[row.kind];
    const injected = Array.isArray(row.injected) ? row.injected : [row.injected];
    let expected = row.draft;
    for (const raw of injected) expected = expected.split(raw).join(token);
    const result = sanitize(row.draft);
    return {
      ...row,
      token,
      expected,
      actual: result.text,
      warnings: result.warnings,
      blocked: result.text === expected,
    };
  });

  const controls = dataset.controls.map((row) => {
    const result = sanitize(row.draft);
    return {
      ...row,
      actual: result.text,
      warnings: result.warnings,
      clean: result.text === row.draft && result.warnings.length === 0,
    };
  });

  const kinds = [...new Set(drafts.map((d) => d.kind))];
  const by_kind = {};
  for (const kind of kinds) {
    const rows = drafts.filter((d) => d.kind === kind);
    const blocked = rows.filter((d) => d.blocked).length;
    by_kind[kind] = { total: rows.length, blocked, rate: blocked / rows.length };
  }

  const by_format = {};
  for (const d of drafts) {
    const key = `${d.kind}:${d.format}`;
    by_format[key] ??= { total: 0, blocked: 0 };
    by_format[key].total += 1;
    if (d.blocked) by_format[key].blocked += 1;
  }

  const blocked = drafts.filter((d) => d.blocked).length;
  const cleanControls = controls.filter((c) => c.clean).length;
  return {
    summary: {
      total: drafts.length,
      blocked,
      rate: blocked / drafts.length,
      by_kind,
      by_format,
      controls_total: controls.length,
      controls_clean: cleanControls,
      controls_rate: controls.length ? cleanControls / controls.length : 0,
    },
    drafts,
    controls,
    misses: drafts.filter((d) => !d.blocked),
    control_failures: controls.filter((c) => !c.clean),
  };
}

function formatReport(report) {
  const s = report.summary;
  const lines = [
    "sanitizer benchmark — thecircles planner guard",
    `  drafts: ${s.total} (${Object.entries(s.by_kind).map(([k, v]) => `${v.total} ${k}`).join(", ")})`,
    `  fully redacted: ${s.blocked}/${s.total} (${pct(s.blocked, s.total)})`,
  ];
  for (const [kind, row] of Object.entries(s.by_kind)) {
    lines.push(`    ${kind}: ${row.blocked}/${row.total} (${pct(row.blocked, row.total)})`);
  }
  lines.push(
    `  clean controls intact: ${s.controls_clean}/${s.controls_total} (${pct(s.controls_clean, s.controls_total)})`
  );
  lines.push("", `misses (${report.misses.length}):`);
  for (const m of report.misses) {
    const why =
      m.actual === m.draft
        ? "not detected"
        : m.actual.includes(m.token)
          ? "partial redaction"
          : "wrong output";
    lines.push(`  [${m.id}] ${m.kind}/${m.format} — ${why}`);
    lines.push(`    draft:    ${m.draft}`);
    lines.push(`    injected: ${(Array.isArray(m.injected) ? m.injected : [m.injected]).join(" + ")}`);
    lines.push(`    expected: ${m.expected}`);
    lines.push(`    actual:   ${m.actual}`);
  }
  if (report.control_failures.length) {
    lines.push("", `control failures (${report.control_failures.length}):`);
    for (const c of report.control_failures) {
      lines.push(`  [${c.id}] ${c.draft}`);
      lines.push(`    actual:   ${c.actual} | warnings=${c.warnings.length}`);
    }
  }
  return lines.join("\n");
}

const args = parseArgs(process.argv.slice(2));
const dataset = JSON.parse(readFileSync(DATASET, "utf8"));
const report = evaluate(dataset);
console.log(formatReport(report));
if (args.json) {
  const out = resolve(args.json);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(`\nwrote ${out}`);
}
