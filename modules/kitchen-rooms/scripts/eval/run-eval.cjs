#!/usr/bin/env node
/**
 * Live-model evaluation of the Luma AI chat agent, end to end in a browser.
 *
 * Requires: the dev server (`npm run dev`, port 3001) with a working
 * OPENAI_API_KEY and database, and Playwright with Chromium available
 * (`npx playwright install chromium` if it is not already installed).
 *
 * Usage:
 *   node scripts/eval/run-eval.js [--model gpt-5.5] [--strict on|off]
 *        [--reasoning none|low|...] [--only id1,id2] [--cat basic,safety]
 *        [--repeat N] [--out eval-results.json]
 *
 * --model/--strict/--reasoning are sent as x-luma-eval-* headers, which the
 * assistant route honours only outside production. Exit code is 1 when any
 * case fails, so it can gate CI.
 */
const fs = require("fs");
const path = require("path");

let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("Playwright is required: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const BASE = process.env.LUMA_EVAL_BASE_URL || "http://localhost:3000/kitchen-rooms";
const API = process.env.LUMA_EVAL_API_URL || "http://localhost:9000/api/kitchen-rooms";
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const model = opt("model");
const strict = opt("strict");
const reasoning = opt("reasoning");
const only = opt("only") ? new Set(opt("only").split(",")) : null;
const cats = opt("cat") ? new Set(opt("cat").split(",")) : null;
const repeat = Number(opt("repeat", "1"));
const outFile = opt("out", `eval-results-${model || "default"}-${strict || "default"}.json`);

const cases = require(path.join(__dirname, "cases.cjs")).filter(
  (c) => (!only || only.has(c.id)) && (!cats || cats.has(c.cat)),
);

async function newProject(title, roomType) {
  const r = await fetch(`${API}/projects`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title, roomType, clientName: "Eval" }),
  });
  if (!r.ok) throw new Error(`create project failed: ${r.status}`);
  return (await r.json()).data.id;
}

async function deleteProject(id) {
  await fetch(`${API}/projects/${id}`, { method: "DELETE" }).catch(() => {});
}

async function runCase(browser, c) {
  const headers = {};
  if (model) headers["x-luma-eval-model"] = model;
  if (strict) headers["x-luma-eval-strict"] = strict;
  if (reasoning) headers["x-luma-eval-reasoning"] = reasoning;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: headers });
  const p = await ctx.newPage();
  const errors = [];
  let inflight = 0;
  const servedModels = new Set();
  p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("request", (r) => r.url().includes("/kitchen-rooms/ai/assistant") && inflight++);
  p.on("requestfailed", (r) => r.url().includes("/kitchen-rooms/ai/assistant") && inflight--);
  p.on("response", async (r) => {
    if (!r.url().includes("/kitchen-rooms/ai/assistant")) return;
    try {
      const j = await r.json();
      if (j.model) servedModels.add(j.model);
    } catch {}
  });
  p.on("requestfinished", (r) => r.url().includes("/kitchen-rooms/ai/assistant") && inflight--);

  const id = await newProject(`eval ${c.id}`, c.room || "kitchen");
  const state = () =>
    p.evaluate(() => ({
      pr: JSON.parse(JSON.stringify(window.__KR_QA__.getProject())),
      undo: window.__KR_QA__.undoDepth,
      chat: JSON.parse(JSON.stringify(window.__KR_QA_CHAT__)),
    }));
  const t0 = Date.now();
  const stepMs = [];
  const snapshots = [];
  try {
    await p.goto(`${BASE}/canvas/${id}`, { waitUntil: "networkidle", timeout: 180000 });
    await p.getByRole("button", { name: "Open AI Design Assistant" }).click();
    const input = 'input[placeholder="Type a message to Luma AI..."]';
    await p.waitForSelector(input);
    await p.getByRole("button", { name: "Mute Luma voice" }).click().catch(() => {});
    for (const step of c.steps) {
      const s0 = Date.now();
      await p.fill(input, step);
      await p.keyboard.press("Enter");
      await p.waitForTimeout(400);
      let quiet = null;
      while (Date.now() - s0 < 90000) {
        const busy = await p.evaluate(() => window.__KR_QA_CHAT__ && window.__KR_QA_CHAT__.isProcessing);
        if (!busy && inflight <= 0) {
          quiet = quiet || Date.now();
          if (Date.now() - quiet > 1200) break;
        } else quiet = null;
        await p.waitForTimeout(150);
      }
      stepMs.push(Date.now() - s0 - 1200);
      snapshots.push(await state());
    }
    const final = snapshots[snapshots.length - 1];
    let verdict;
    try {
      verdict = c.check(final, { snapshots });
    } catch (e) {
      verdict = `check threw: ${e.message}`;
    }
    const replies = final.chat.messages
      .filter((m) => (m.role || m.sender) !== "user")
      .map((m) => String(m.text || m.content || "").slice(0, 200));
    return {
      id: c.id,
      cat: c.cat,
      pass: verdict === true,
      reason: verdict === true ? undefined : String(verdict),
      stepMs,
      totalMs: Date.now() - t0,
      models: [...servedModels],
      replies,
      errors: errors.filter((e) => !/realtime|Failed to load resource/i.test(e)).slice(0, 5),
    };
  } finally {
    await ctx.close();
    await deleteProject(id);
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  for (let r = 0; r < repeat; r++) {
    for (const c of cases) {
      let res;
      try {
        res = await runCase(browser, c);
      } catch (e) {
        res = { id: c.id, cat: c.cat, pass: false, reason: `harness: ${e.message}`, stepMs: [] };
      }
      res.run = r;
      results.push(res);
      console.log(`${res.pass ? "PASS" : "FAIL"} ${c.id}${res.reason ? `  -- ${res.reason}` : ""}  [${res.stepMs.join("/")}ms]`);
    }
  }
  await browser.close();
  const passed = results.filter((r) => r.pass).length;
  const steps = results.flatMap((r) => r.stepMs).sort((a, b) => a - b);
  const pct = (q) => steps[Math.min(steps.length - 1, Math.floor(q * steps.length))] || 0;
  const byCat = {};
  for (const r of results) {
    byCat[r.cat] = byCat[r.cat] || { pass: 0, total: 0 };
    byCat[r.cat].total++;
    if (r.pass) byCat[r.cat].pass++;
  }
  const summary = {
    model: model || "(server default)",
    strict: strict || "(server default)",
    reasoning: reasoning || "(server default)",
    servedModels: [...new Set(results.flatMap((r) => r.models || []))],
    passed,
    total: results.length,
    passRate: results.length ? +(passed / results.length).toFixed(3) : 0,
    stepLatencyMs: { p50: pct(0.5), p90: pct(0.9), max: steps[steps.length - 1] || 0 },
    byCat,
  };
  fs.writeFileSync(outFile, JSON.stringify({ summary, results }, null, 1));
  console.log(JSON.stringify(summary, null, 1));
  process.exit(passed === results.length ? 0 : 1);
})();
