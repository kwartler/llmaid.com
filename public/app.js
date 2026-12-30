// AI assisted with Claude
// llmaid.com (Data Doctor): an LLM suggests cleaning steps in base R, the student decides.
// Learning goals: (1) AI cleaning suggestions can be wrong, (2) the analyst accepts or
// rejects each with a reason, (3) only a profile and a few rows are sent to the model.
(function () {
  "use strict";

  const CFG = window.LLMAID_CONFIG;
  const STATE_KEY = "llmaid_state_v2";
  const systemPrompt = (frame) =>
    "You are a careful data analyst. You will see a column profile and a few sample rows from a CSV that was read into R " +
    "as a data frame named " + frame + " with read.csv(..., stringsAsFactors = FALSE). Propose 6 to 10 cleaning steps, one focused " +
    "change per step, in the order they should run. Write base R only: no tidyverse or other packages. In any function use an " +
    "explicit return() and an explicit else block, and loop with 1:nrow(x) or 1:length(x), never seq_along() or seq_len(). " +
    "The readers are new to R: put each statement on its own line (use \\n in the JSON string), never join statements with semicolons. " +
    "Each step's code must run after the previous steps and update " + frame + ". Return only a JSON array and no other text. " +
    "Each item has: title (short), why (one sentence citing what you saw in the profile), r_code (string).";

  const $ = (id) => document.getElementById(id);
  let data = { header: [], rows: [] };
  let profile = [];
  let store = freshStore();
  let sc = CFG.scenarios[0];   // current scenario config
  let app = store.work[sc.id]; // current scenario work

  function freshWork() { return { steps: [], reflection: "", raw: "" }; }
  function freshStore() {
    const w = {};
    CFG.scenarios.forEach(x => { w[x.id] = freshWork(); });
    return { current: CFG.scenarios[0].id, work: w };
  }
  function save() { try { localStorage.setItem(STATE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  function load() {
    try {
      const r = localStorage.getItem(STATE_KEY);
      if (r) { const o = JSON.parse(r); store = freshStore(); store.current = o.current || store.current; Object.assign(store.work, o.work || {}); }
    } catch (e) { store = freshStore(); }
  }
  function useScenario(id) {
    sc = CFG.scenarios.find(x => x.id === id) || CFG.scenarios[0];
    store.current = sc.id;
    app = store.work[sc.id];
    save();
  }
  function publicUrl() { return CFG.siteUrl + sc.file; }
  function scriptName() { return "clean_" + sc.frame + ".R"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // ---------- CSV and profile ----------
  function parseCSV(text) {
    const out = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); cell = "";
        if (row.length > 1 || row[0] !== "") out.push(row);
        row = [];
      } else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); out.push(row); }
    return { header: out[0] || [], rows: out.slice(1) };
  }

  function buildProfile() {
    const seen = new Set();
    let dups = 0;
    for (const r of data.rows) { const k = r.join("\u0001"); if (seen.has(k)) dups++; else seen.add(k); }
    profile = data.header.map((name, j) => {
      const vals = data.rows.map(r => (r[j] == null ? "" : r[j]));
      const filled = vals.filter(v => v.trim() !== "");
      const numeric = filled.filter(v => v.trim() !== "" && !isNaN(Number(v))).length;
      const counts = {};
      for (const v of vals) counts[v] = (counts[v] || 0) + 1;
      const distinct = Object.keys(counts);
      const examples = distinct.filter(v => v !== "").sort((a, b) => counts[b] - counts[a]).slice(0, 8);
      return {
        name: name, missing: vals.length - filled.length, distinct: distinct.length,
        type: filled.length && numeric / filled.length >= 0.95 ? "number" : (numeric / Math.max(1, filled.length) > 0.5 ? "mostly numbers" : "text"),
        examples: examples
      };
    });
    profile.dups = dups;
  }

  function profileText() {
    const lines = ["Rows: " + data.rows.length + ". Exact duplicate rows: " + profile.dups + ".", "", "Columns:"];
    for (const c of profile) {
      lines.push("- " + c.name + ": " + c.type + ", " + c.missing + " blank, " + c.distinct + " distinct values. Common values: " +
        c.examples.map(v => JSON.stringify(v)).join(", "));
    }
    lines.push("", "First " + CFG.sampleRows + " rows (CSV):", data.header.join(","));
    for (const r of data.rows.slice(0, CFG.sampleRows)) lines.push(r.map(v => /[",]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(","));
    return lines.join("\n");
  }

  function renderData() {
    $("intro").textContent = sc.intro;
    $("rowCount").textContent = data.rows.length + " rows and " + data.header.length + " columns";
    $("dataLink").href = sc.file;
    $("dataLink").setAttribute("download", sc.file.split("/").pop());
    $("nSample").textContent = CFG.sampleRows;
    $("modelName").textContent = CFG.modelLabel;
    let h = "<tr><th>Column</th><th>Looks like</th><th>Blank</th><th>Distinct</th><th>Common values</th></tr>";
    for (const c of profile) {
      h += "<tr><td>" + esc(c.name) + "</td><td" + (c.type === "mostly numbers" ? " class='warn'" : "") + ">" + c.type + "</td><td" +
        (c.missing ? " class='warn'" : "") + ">" + c.missing + "</td><td>" + c.distinct + "</td><td class='vals'>" +
        c.examples.map(esc).join(" · ") + "</td></tr>";
    }
    $("profile").innerHTML = h + "<tr><td colspan='5' class='vals'>Exact duplicate rows: " + profile.dups + "</td></tr>";
    $("sample").innerHTML = "<tr>" + data.header.map(x => "<th>" + esc(x) + "</th>").join("") + "</tr>" +
      data.rows.slice(0, CFG.sampleRows).map(r => "<tr>" + r.map(v => "<td>" + esc(v) + "</td>").join("") + "</tr>").join("");
    $("promptPreview").textContent = "SYSTEM PROMPT\n" + systemPrompt(sc.frame) + "\n\nUSER MESSAGE\n" + profileText();
  }

  // ---------- ask the model ----------
  // Put each R statement on its own line if the model joined them with semicolons.
  function oneStatementPerLine(code) {
    let out = "", q = "";
    for (let i = 0; i < code.length; i++) {
      const c = code[i];
      if (q) { out += c; if (c === "\\") { out += code[++i] || ""; } else if (c === q) q = ""; }
      else if (c === '"' || c === "'" || c === "`") { q = c; out += c; }
      else if (c === "#") { const e = code.indexOf("\n", i); const end = e < 0 ? code.length : e; out += code.slice(i, end); i = end - 1; }
      else if (c === ";") { out += "\n"; while (code[i + 1] === " ") i++; }
      else out += c;
    }
    return out.trim();
  }

  function parseSteps(text) {
    let t = String(text || "").replace(/```(json)?/gi, "");
    const a = t.indexOf("["), b = t.lastIndexOf("]");
    if (a < 0 || b <= a) throw new Error("The model did not return a list of steps. Try again.");
    const arr = JSON.parse(t.slice(a, b + 1));
    return arr.filter(x => x && x.r_code).map((x, i) => ({
      n: i + 1, title: String(x.title || "Step " + (i + 1)), why: String(x.why || ""), code: oneStatementPerLine(String(x.r_code)),
      decision: "", reason: ""
    }));
  }

  async function ask() {
    $("askErr").textContent = "";
    if (app.steps.length && !(await DMB.confirmModal("Ask again?", "This replaces the current steps and your decisions.", "Ask again"))) return;
    $("ask").disabled = true;
    $("askStatus").textContent = "The model is reading the profile and writing steps...";
    try {
      const r = await DMB.chat({
        model: CFG.model,
        messages: [{ role: "system", content: systemPrompt(sc.frame) }, { role: "user", content: profileText() }],
        max_tokens: 8000, stream: true, label: "cleaning steps: " + sc.id,
        onDelta: () => { $("askStatus").textContent = "Writing steps..."; }
      });
      app.steps = parseSteps(r.text);
      app.raw = r.text;
      $("askStatus").textContent = app.steps.length + " steps suggested.";
      save();
      render();
    } catch (e) {
      $("askErr").textContent = e.message;
      $("askStatus").textContent = "";
    }
    $("ask").disabled = false;
  }

  // ---------- review and script ----------
  function renderSteps() {
    $("reviewCard").hidden = !app.steps.length;
    $("steps").innerHTML = app.steps.map((s, i) =>
      '<div class="step ' + (s.decision === "accept" ? "accepted" : s.decision === "reject" ? "rejected" : "") + '">' +
      "<h3>" + (i + 1) + ". " + esc(s.title) + '</h3><p class="why">' + esc(s.why) + '</p><pre class="pre code">' + esc(s.code) + "</pre>" +
      '<div class="choice"><button type="button" class="acc' + (s.decision === "accept" ? " on" : "") + '" data-i="' + i + '" data-d="accept">Accept</button>' +
      '<button type="button" class="rej' + (s.decision === "reject" ? " on" : "") + '" data-i="' + i + '" data-d="reject">Reject</button>' +
      '<input type="text" data-r="' + i + '" placeholder="Why? (one line)" value="' + esc(s.reason) + '" aria-label="Reason for step ' + (i + 1) + '"></div></div>'
    ).join("");
    $("steps").querySelectorAll("button[data-d]").forEach(b => b.addEventListener("click", () => {
      app.steps[Number(b.dataset.i)].decision = b.dataset.d; save(); render();
    }));
    $("steps").querySelectorAll("input[data-r]").forEach(inp => inp.addEventListener("input", () => {
      app.steps[Number(inp.dataset.r)].reason = inp.value; save(); renderScript();
    }));
  }

  function scriptText() {
    const acc = app.steps.filter(s => s.decision === "accept");
    const rej = app.steps.filter(s => s.decision === "reject");
    const out = [
      "# Clean the course data: " + sc.label,
      "# Steps suggested by " + CFG.model + " on llmaid.com, accepted or rejected by me.",
      "",
      sc.frame + ' <- read.csv("' + publicUrl() + '", stringsAsFactors = FALSE)',
      ""
    ];
    for (const s of acc) {
      out.push("# Step " + s.n + ": " + s.title, "# Why: " + s.why, "# My reason: " + (s.reason || "(none given)"), s.code.trim(), "");
    }
    if (rej.length) {
      out.push("# Rejected steps (not run):");
      for (const s of rej) out.push("# Step " + s.n + ": " + s.title + ". My reason: " + (s.reason || "(none given)"));
      out.push("");
    }
    out.push("nrow(" + sc.frame + ")", "str(" + sc.frame + ")", "summary(" + sc.frame + ")");
    return out.join("\n");
  }

  function renderScript() {
    const decided = app.steps.some(s => s.decision);
    $("scriptCard").hidden = !decided;
    $("submitCard").hidden = !decided;
    if (decided) $("script").textContent = scriptText();
  }

  function render() {
    renderSteps();
    renderScript();
    $("reflection").value = app.reflection || "";
  }

  // ---------- export ----------
  async function doExport() {
    app.reflection = $("reflection").value; save();
    $("exportErr").textContent = "";
    const undecided = app.steps.filter(s => !s.decision).length;
    const noReason = app.steps.filter(s => s.decision && !s.reason.trim()).length;
    const missing = [];
    if (undecided) missing.push(undecided + " steps need Accept or Reject");
    if (noReason) missing.push(noReason + " steps need a reason");
    // Reflection: at least three sentences (3+ words each, ending in . ! or ?) and a number (the nrow() result).
    const sentences = app.reflection.split(/[.!?]+(?:\s|$)/).filter(x => x.trim().split(/\s+/).length >= 3);
    if (sentences.length < 3) missing.push("write a longer reflection (at least three sentences)");
    if (!/\d/.test(app.reflection)) missing.push("include your nrow() result as a number in the reflection");
    if (missing.length) { $("exportErr").textContent = "Before you download: " + missing.join(", ") + "."; return; }
    await DMB.exportBundle({
      fileTag: sc.id,
      reflection: app.reflection,
      artifacts: {
        scenario: sc.id,
        dataset: publicUrl(),
        model: CFG.model,
        model_raw_reply: app.raw,
        what_the_model_saw: profileText(),
        steps: app.steps.map(s => ({ n: s.n, title: s.title, why: s.why, r_code: s.code, decision: s.decision || null, reason: s.reason })),
        r_script: scriptText()
      }
    });
  }

  function wire() {
    $("ask").addEventListener("click", ask);
    $("downloadR").addEventListener("click", () => DMB.download(scriptName(), scriptText(), "text/plain"));
    $("scenario").innerHTML = CFG.scenarios.map(x => '<option value="' + x.id + '">' + esc(x.label) + "</option>").join("");
    $("scenario").addEventListener("change", async () => {
      useScenario($("scenario").value);
      $("askStatus").textContent = ""; $("askErr").textContent = ""; $("exportErr").textContent = "";
      await loadData();
      render();
    });
    $("reflection").addEventListener("input", () => { app.reflection = $("reflection").value; save(); });
    $("export").addEventListener("click", doExport);
    $("reset").addEventListener("click", async () => {
      const ok = await DMB.confirmModal("Clear and start over?", "This clears the suggested steps, decisions and reflections for both scenarios, and the session cost, from this browser. Download your submissions first if you need them. Your access code stays saved.", "Clear everything");
      if (!ok) return;
      try { localStorage.removeItem(STATE_KEY); } catch (e) { /* ignore */ }
      DMB.newSession();
      store = freshStore();
      useScenario(sc.id);
      $("askStatus").textContent = ""; $("askErr").textContent = ""; $("exportErr").textContent = "";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  async function start() {
    DMB.init({ appId: CFG.appId, assignmentId: CFG.assignmentId, appVersion: CFG.appVersion, apiBase: CFG.apiBase });
    load();
    wire();
    useScenario(store.current);
    $("scenario").value = sc.id;
    await loadData();
    render();
  }

  async function loadData() {
    try {
      const res = await fetch(sc.file);
      data = parseCSV(await res.text());
      buildProfile();
      renderData();
    } catch (e) {
      $("askErr").textContent = "Could not load the course data. Reload the page.";
    }
  }

  start();
})();
