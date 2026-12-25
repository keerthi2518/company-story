/* Draws the story. All text from a file goes in as text, never as HTML. */
(function () {
  "use strict";
  const { buildStory, money, dateText, StoryError } = window.Story;
  const MAX_BYTES = 2 * 1024 * 1024;
  const SHOW_YEARS = 12;
  const SHOW_ISSUES = 8;

  const $ = (id) => document.getElementById(id);
  const main = $("story");

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value === null || value === undefined || value === false) continue;
      if (key === "style") node.style.cssText = value;
      else node.setAttribute(key, value);
    }
    node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }

  /* Shows only the latest (or first) few items, with a button for the rest. */
  function limited(container, items, limit, keep, label) {
    const extra = items.length - limit;
    container.append(...items);
    if (extra <= 0) return [container];
    const hidden = keep === "last" ? items.slice(0, extra) : items.slice(limit);
    hidden.forEach((n) => (n.hidden = true));
    const button = el("button", { type: "button", class: "button more" }, `Show ${extra} ${label}`);
    button.addEventListener("click", () => {
      hidden.forEach((n) => (n.hidden = false));
      button.remove();
    });
    return keep === "last" ? [button, container] : [container, button];
  }

  const tags = (flags) =>
    flags.length
      ? el("div", { class: "tags" }, flags.map((f) => el("a", { class: `tag ${f.level}`, href: `#${f.id}` },
          `${f.level === "check" ? "Check: " : "Fixed: "}${f.title}`)))
      : null;

  // Stops "FY 2017-18" and "₹11.25 crore" from breaking across two lines.
  const keepTogether = (sentence) =>
    sentence.split(/(FY \d{4}-\d{2}|₹[\d.,]+ (?:lakh|crore))/).map((part, i) =>
      (i % 2 ? el("span", { class: "nowrap" }, part) : part));

  /* ---------- sections ---------- */

  function hero(story) {
    const known = (key) => story.years.filter((y) => y.accounts && y.accounts[key] !== null);
    const revenue = known("revenue").at(-1);
    const profit = known("profit").at(-1);
    const fact = (label, value, note) => el("div", null, el("dt", null, label), el("dd", null, value, note ? el("small", null, note) : null));
    const names = story.directors.slice(0, 3).join(", ");
    const loanText = {
      none: ["None on record", ""],
      repaid: ["Repaid", "All loans in the file"],
      open: [money(story.loanAmount), "Not recorded as repaid"],
      unclear: ["Needs checking", "The loan dates do not add up"],
    }[story.loan];
    const margin = profit && revenue && profit.start === revenue.start && revenue.accounts.revenue > 0
      ? `${((profit.accounts.profit / revenue.accounts.revenue) * 100).toFixed(1)}% of revenue, ${profit.label}`
      : profit && profit.label;

    return el("section", { class: "hero" },
      el("p", { class: "company" }, story.company),
      el("h1", null, keepTogether(story.title)),
      el("p", { class: "subtitle" }, story.subtitle),
      el("dl", { class: "facts" },
        fact("Latest revenue", revenue ? money(revenue.accounts.revenue) : "Not available", revenue && revenue.label),
        fact(profit && profit.accounts.profit < 0 ? "Latest loss" : "Latest profit", profit ? money(Math.abs(profit.accounts.profit)) : "Not available", margin),
        fact("Directors now", names || "Not available", story.directors.length > 3 ? `and ${story.directors.length - 3} more` : null),
        fact("Loans", loanText[0], loanText[1])));
  }

  function checks(story) {
    const open = story.issues.filter((i) => i.level === "check");
    if (!open.length) return null;
    const items = open.map((i) => el("li", null, el("a", { href: `#${i.id}` }, i.title)));
    return el("section", { class: "block checks" },
      el("h2", null, `${open.length} ${open.length === 1 ? "thing" : "things"} to check before you rely on this`),
      limited(el("ul"), items, 6, "first", "more"));
  }

  function chart(title, key, years) {
    const values = years.map((y) => (y.accounts ? y.accounts[key] : null)).filter((v) => v !== null);
    const high = Math.max(0, ...values);
    const low = Math.min(0, ...values);
    const span = high - low || 1;
    const zero = (-low / span) * 100;

    const rows = years.map((y) => {
      const value = y.accounts ? y.accounts[key] : null;
      const label = el("span", { class: "nowrap" }, y.label);
      if (value === null) {
        return el("li", { class: "row" }, label, el("div", { class: "track gap" }), el("span", { class: "value none" }, "Not filed"));
      }
      const width = (Math.abs(value) / span) * 100;
      const loss = value < 0;
      const flag = y.accounts.corrected && y.flags.find((f) => f.title.includes("wrong unit"));
      return el("li", { class: "row" }, label,
        el("div", { class: "track", "aria-hidden": "true" },
          el("div", { class: `fill ${loss ? "loss" : key}`, style: `left:${loss ? zero - width : zero}%;width:${width}%` }),
          low < 0 ? el("div", { class: "zero", style: `left:${zero}%` }) : null),
        el("span", { class: "value" },
          flag ? el("a", { href: `#${flag.id}`, title: "We corrected the unit. See why." }, `${money(value)} *`) : money(value)));
    });

    return el("div", { class: "chart" },
      el("h3", null, title),
      limited(el("ol"), rows, SHOW_YEARS, "last", "earlier years"),
      low < 0 ? el("p", { class: "key" }, "Red bars pointing left are losses.") : null,
      years.some((y) => y.accounts && y.accounts.corrected) ? el("p", { class: "key" }, "* Unit corrected by us. Tap the figure to see why.") : null);
  }

  function charts(story) {
    const withAccounts = story.years.filter((y) => y.accounts);
    if (!withAccounts.length) return null;
    const first = withAccounts[0].start, last = withAccounts.at(-1).start;
    const byStart = new Map(story.years.map((y) => [y.start, y]));
    const years = [];
    for (let s = Math.max(first, last - 100); s <= last; s++) {
      years.push(byStart.get(s) || { start: s, label: `FY ${s}-${String((s + 1) % 100).padStart(2, "0")}`, accounts: null, flags: [] });
    }
    return el("section", { class: "block" },
      el("h2", null, "Revenue and profit"),
      el("p", { class: "lead" }, "Revenue is what the company sold. Profit is what was left after costs. Each chart has its own scale."),
      el("div", { class: "charts" }, chart("Revenue", "revenue", years), chart("Profit or loss", "profit", years)));
  }

  function register(story) {
    const items = story.years.map((y) =>
      el("li", { class: `year${y.accounts ? "" : " no-accounts"}` },
        el("h3", null, y.label),
        el("div", { class: "year-body" },
          el("p", { class: "summary" }, y.summary),
          el("ul", { class: "events" }, y.events.map((e) =>
            el("li", null,
              el("time", { datetime: e.date }, dateText(e.date)),
              el("div", null, e.title, e.detail ? el("span", null, e.detail) : null, tags(e.flags.filter((f) => !y.flags.includes(f))))))),
          tags(y.flags))));
    return el("section", { class: "block" },
      el("h2", null, "Year by year"),
      el("p", { class: "lead" }, "Financial years run from April to March. Events are placed by the date they were filed."),
      limited(el("ol", { class: "register" }), items, SHOW_YEARS, "last", "earlier years"));
  }

  function issueList(story) {
    if (!story.issues.length) return null;
    const sorted = [...story.issues].sort((a, b) => (a.level === b.level ? 0 : a.level === "check" ? -1 : 1));
    const items = sorted.map((i) =>
      el("li", { id: i.id },
        el("span", { class: `tag kind ${i.level}` }, i.level === "check" ? "Please check" : "Fixed"),
        el("h3", null, i.title),
        el("p", null, i.found),
        el("p", { class: "did" }, i.did)));
    return el("section", { class: "block" },
      el("h2", null, "Problems in the data"),
      el("p", { class: "lead" }, "What we found in the filings and what we did about each one."),
      limited(el("ul", { class: "issues" }), items, SHOW_ISSUES, "first", "more problems"));
  }

  // A link to a hidden item must reveal it first.
  function reveal() {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target && target.hidden) {
      target.hidden = false;
      target.scrollIntoView();
    }
  }
  window.addEventListener("hashchange", reveal);

  /* ---------- loading ---------- */

  function showProblem(message) {
    document.title = "Could not show this file";
    const retry = el("button", { type: "button", class: "button primary" }, "Open another file");
    retry.addEventListener("click", () => toggleOpener(true));
    main.replaceChildren(el("section", { class: "problem", role: "alert" },
      el("h1", null, "We could not show this file"), el("p", null, message), retry));
  }

  function show(input) {
    let story;
    try {
      story = buildStory(input);
    } catch (error) {
      if (!(error instanceof StoryError)) console.error(error);
      showProblem(error instanceof StoryError ? error.message : "Something in this file could not be read.");
      return;
    }
    history.replaceState(null, "", location.pathname + location.search);
    document.title = `${story.company}: company story`;
    main.replaceChildren(...[hero(story), checks(story), charts(story), register(story), issueList(story)].filter(Boolean));
    window.scrollTo(0, 0);
  }

  function toggleOpener(open) {
    $("opener").hidden = !open;
    $("open-toggle").setAttribute("aria-expanded", String(open));
    $("open-toggle").textContent = open ? "Close" : "Open another file";
    if (open) window.scrollTo(0, 0);
  }

  async function loadSample() {
    try {
      const response = await fetch("filings.json");
      if (!response.ok) throw new Error(response.status);
      show(await response.text());
    } catch {
      showProblem("The sample filings did not load. Check your connection and reload the page.");
    }
  }

  function longExample() {
    const filings = [{ id: "L1", form: "Incorporation", filed: "1985-06-01", directors: ["Venkataraghavan Subramaniam Krishnamurthy Iyer", "A", "B", "C", "D"] }];
    for (let y = 1985; y < 2025; y++) {
      filings.push({ id: `L${y}`, form: "Accounts", filed: `${y + 1}-10-20`, financial_year: `${y}-${String((y + 1) % 100).padStart(2, "0")}`,
        unit: "lakhs", revenue: Math.round(40 * 1.13 ** (y - 1985)), profit: y % 7 === 0 ? -5 : Math.round(3 * 1.13 ** (y - 1985)) });
    }
    return { company: "The Extraordinarily Long Named Integrated Packaging, Printing and Allied Industrial Products Manufacturing Company of Southern India Private Limited", filings };
  }

  $("open-toggle").addEventListener("click", () => toggleOpener($("opener").hidden));
  $("file").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    toggleOpener(false);
    if (file.size > MAX_BYTES) return showProblem("This file is larger than 2 MB. Split it and try again.");
    try { show(await file.text()); }
    catch { showProblem("Your browser could not read this file."); }
  });
  $("paste-go").addEventListener("click", () => {
    toggleOpener(false);
    show($("paste").value);
  });
  document.querySelectorAll("[data-example]").forEach((button) =>
    button.addEventListener("click", () => {
      toggleOpener(false);
      const kind = button.dataset.example;
      if (kind === "sample") loadSample();
      else show(kind === "empty" ? "" : kind === "broken" ? '{"company": "Cut off", "filings": [' : longExample());
    }));

  loadSample();
})();
