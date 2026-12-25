/*
 * Turns raw filings into a story. No page code here, so it can be tested in Node.
 * Money is converted to rupees as soon as it is read.
 */
(function (root) {
  "use strict";

  const UNITS = { rupees: 1, lakhs: 1e5, crores: 1e7 };
  const MAX_FILINGS = 5000;

  class StoryError extends Error {}

  /* ---------- formatting ---------- */

  function money(rupees) {
    const sign = rupees < 0 ? "−" : "";
    const n = Math.abs(rupees);
    const short = (v) => Number(v.toFixed(2)).toLocaleString("en-IN");
    if (n >= 1e7) return `${sign}₹${short(n / 1e7)} crore`;
    if (n >= 1e5) return `${sign}₹${short(n / 1e5)} lakh`;
    return `${sign}₹${Math.round(n).toLocaleString("en-IN")}`;
  }

  function dateText(iso) {
    if (!iso) return "Date unknown";
    return new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
    });
  }

  const fyLabel = (start) => `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
  const fyName = (start) => `FY ${fyLabel(start)}`;

  function list(items) {
    if (items.length < 2) return items.join("");
    return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
  }

  /* ---------- reading single values ---------- */

  // Accepts 2019-10-29 and 29/10/2019. Rejects dates that do not exist.
  function parseDate(value) {
    if (typeof value !== "string") return null;
    let m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    let y, mo, d, reformatted = false;
    if (m) [, y, mo, d] = m.map(Number);
    else {
      m = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (!m) return null;
      [, d, mo, y] = m.map(Number);
      reformatted = true;
    }
    const date = new Date(Date.UTC(y, mo - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
    return { iso: date.toISOString().slice(0, 10), reformatted };
  }

  // "2016-17" -> 2016
  function parseFY(value) {
    const m = typeof value === "string" && value.match(/^(\d{4})-(\d{2})$/);
    if (!m || (Number(m[1]) + 1) % 100 !== Number(m[2])) return null;
    return Number(m[1]);
  }

  // Indian financial year runs April to March.
  function fyOfDate(iso) {
    const [y, m] = iso.split("-").map(Number);
    return m >= 4 ? y : y - 1;
  }

  const number = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const text = (v, fallback) => (typeof v === "string" && v.trim() ? v.trim() : fallback);
  const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  };

  /* ---------- main ---------- */

  function buildStory(input, options = {}) {
    const today = options.today || new Date().toISOString().slice(0, 10);

    if (typeof input === "string") {
      if (!input.trim()) throw new StoryError("The file is empty. Choose a filings file that has content.");
      try { input = JSON.parse(input); }
      catch { throw new StoryError("This is not valid JSON. It may be cut off, or have a missing comma or bracket."); }
    }
    if (!input || typeof input !== "object" || !Array.isArray(input.filings)) {
      throw new StoryError('This file has no list of filings. It needs a "filings" list, like the sample file.');
    }
    if (input.filings.length === 0) {
      throw new StoryError("The list of filings is empty, so there is no story to tell yet.");
    }
    if (input.filings.length > MAX_FILINGS) {
      throw new StoryError(`This file has ${input.filings.length.toLocaleString("en-IN")} filings. The limit is ${MAX_FILINGS.toLocaleString("en-IN")}.`);
    }

    const issues = [];
    // level "check": the reader should confirm it. level "fixed": safely handled.
    function issue(level, title, found, did) {
      const id = `issue-${issues.length + 1}`;
      issues.push({ id, level, title, found, did });
      return { id, level, title };
    }

    /* 1. Normalise dates, then drop exact duplicates. */
    const filings = [];
    const seen = new Map();
    let unreadable = 0;
    input.filings.forEach((raw) => {
      if (!raw || typeof raw !== "object" || typeof raw.form !== "string") { unreadable++; return; }
      const date = parseDate(raw.filed);
      const f = { ...raw, id: text(raw.id, "no number"), date: date ? date.iso : null, flags: [] };
      const key = JSON.stringify(Object.keys(raw).sort().map((k) => [k, k === "filed" && date ? date.iso : raw[k]]));
      if (seen.has(key)) {
        const first = seen.get(key);
        if (!first.copies) first.copies = 1;
        first.copies++;
        if (date && date.reformatted) first.otherDate = raw.filed;
        if (first.reformatted) first.otherDate = first.filed;
        return;
      }
      f.reformatted = Boolean(date && date.reformatted);
      seen.set(key, f);
      filings.push(f);
    });

    if (!filings.length) throw new StoryError("None of the entries in this file could be read as a filing.");
    if (unreadable) issue("check", "Some entries could not be read", `${unreadable} entries had no form type.`, "Left them out.");

    for (const f of filings) {
      if (f.copies) {
        const format = f.otherDate ? ` One copy wrote the date as ${f.otherDate}.` : "";
        f.flags.push(issue("fixed", "Same filing listed twice", `Filing ${f.id} appears ${f.copies} times.${format}`, "Counted it once."));
      } else if (f.reformatted) {
        f.flags.push(issue("fixed", "Date in a different format", `Filing ${f.id} has the date ${f.filed}.`, `Read it as day/month/year: ${dateText(f.date)}.`));
      }
      if (!f.date) {
        f.flags.push(issue("check", "Filing date missing or impossible", `Filing ${f.id} has the date "${String(f.filed)}".`, "Kept the filing, without a date."));
      } else if (f.date > today) {
        f.flags.push(issue("check", "Filing dated in the future", `Filing ${f.id} is dated ${dateText(f.date)}.`, "Shown as recorded."));
      }
    }

    const ids = new Map();
    filings.forEach((f) => ids.set(f.id, (ids.get(f.id) || 0) + 1));
    for (const [id, count] of ids) {
      if (count > 1 && id !== "no number") issue("check", "Two different filings share a number", `${count} filings with different details are numbered ${id}.`, "Kept all of them.");
    }

    filings.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));

    const years = new Map();
    function yearOf(start) {
      if (!years.has(start)) years.set(start, { start, label: fyName(start), accounts: null, events: [], flags: [] });
      return years.get(start);
    }

    /* 2. Accounts: convert units, then pick one set per year. */
    const byYear = new Map();
    const unitsUsed = new Set();
    let incorporated = null;

    for (const f of filings) {
      if (f.form !== "Accounts") continue;
      const fy = parseFY(f.financial_year);
      if (fy === null) {
        issue("check", "Accounts without a valid year", `Filing ${f.id} gives the year as "${String(f.financial_year)}".`, "Left it out of the figures.");
        continue;
      }
      const unit = String(f.unit || "").toLowerCase();
      if (!UNITS[unit]) {
        f.flags.push(issue("check", "Unknown money unit", `${fyName(fy)} accounts use the unit "${String(f.unit)}".`, "Left these figures out rather than guess."));
        yearOf(fy).flags.push(...f.flags);
        continue;
      }
      unitsUsed.add(unit);
      let revenue = number(f.revenue);
      const profit = number(f.profit);
      if (revenue !== null && revenue < 0) revenue = null;
      if (revenue === null || profit === null) {
        f.flags.push(issue("check", "A figure is missing or invalid", `${fyName(fy)} accounts (filing ${f.id}) have no usable ${revenue === null ? "revenue" : "profit"} figure.`, "Shown as not available."));
      }
      if (f.date && f.date <= `${fy + 1}-03-31`) {
        f.flags.push(issue("check", "Accounts filed before the year ended", `${fyName(fy)} accounts are dated ${dateText(f.date)}.`, "Shown as recorded."));
      }
      if (!byYear.has(fy)) byYear.set(fy, []);
      byYear.get(fy).push({
        filing: f,
        revenue: revenue === null ? null : revenue * UNITS[unit],
        profit: profit === null ? null : profit * UNITS[unit],
        unit,
      });
    }

    if (unitsUsed.size > 1) {
      issue("fixed", "Money was filed in different units", `Accounts use ${list([...unitsUsed])}.`, "Converted everything to rupees, shown as lakh or crore.");
    }

    for (const [fy, versions] of byYear) {
      const chosen = versions[versions.length - 1]; // sorted by date, so the latest
      const year = yearOf(fy);
      year.accounts = { revenue: chosen.revenue, profit: chosen.profit, filed: chosen.filing.date, id: chosen.filing.id };
      year.flags.push(...chosen.filing.flags);
      versions.slice(0, -1).forEach((v) => year.flags.push(...v.filing.flags));
      if (versions.length > 1) {
        const old = versions[versions.length - 2];
        const show = (v) => (v === null ? "not available" : money(v));
        const marked = /revis|restat|amend/i.test(String(chosen.filing.note || ""));
        year.flags.push(issue(
          marked ? "fixed" : "check",
          marked ? "Accounts were revised" : "Two sets of accounts for one year",
          `${fyName(fy)} was filed again on ${dateText(chosen.filing.date)}. Revenue changed from ${show(old.revenue)} to ${show(chosen.revenue)}, profit from ${show(old.profit)} to ${show(chosen.profit)}.`,
          "Used the later figures."
        ));
      }
    }

    /* 3. Catch a wrong unit label: a year wildly unlike the years around it. */
    const series = [...byYear.keys()].sort((a, b) => a - b)
      .map((fy) => years.get(fy))
      .filter((y) => y.accounts.revenue > 0);
    const original = series.map((y) => y.accounts.revenue);
    series.forEach((year, i) => {
      const near = [...original.slice(Math.max(0, i - 2), i), ...original.slice(i + 1, i + 3)];
      if (!near.length) return;
      const usual = median(near);
      const ratio = original[i] / usual;
      if (ratio > 1 / 30 && ratio < 30) return;
      const factor = [100, 0.01, 1e5, 1e-5, 1e7, 1e-7].find((k) => ratio * k > 1 / 3 && ratio * k < 3);
      const acc = year.accounts;
      if (factor && near.length >= 2) {
        const was = money(acc.revenue);
        acc.revenue *= factor;
        if (acc.profit !== null) acc.profit *= factor;
        acc.corrected = true;
        year.flags.push(issue("check", `${year.label} looks like it has the wrong unit`,
          `As filed, revenue is ${was}. The years around it are about ${money(usual)}.`,
          `Read it as ${money(acc.revenue)}, which fits the trend. Please confirm against the original document.`));
      } else {
        year.flags.push(issue("check", `${year.label} revenue is very unlike other years`,
          `Revenue is ${money(acc.revenue)}, against about ${money(usual)} nearby.`, "Left it as filed."));
      }
    });

    /* 4. Everything else becomes an event in the year it happened. */
    const directors = new Set();
    const loans = [];
    const returns = new Set();

    function addEvent(f, fy, title, detail) {
      const event = { date: f.date, title, detail, flags: f.flags };
      if (fy === null) return;
      yearOf(fy).events.push(event);
      return event;
    }

    for (const f of filings) {
      if (f.form === "Accounts") continue;
      const fy = f.date ? fyOfDate(f.date) : null;

      if (f.form === "Incorporation") {
        const names = Array.isArray(f.directors) ? f.directors.filter((n) => typeof n === "string") : [];
        names.forEach((n) => directors.add(n));
        incorporated = f.date;
        const capital = number(f.capital_inr);
        addEvent(f, fy, "Company incorporated",
          [names.length && `Directors: ${list(names)}.`, capital !== null && `Starting capital ${money(capital)}.`].filter(Boolean).join(" "));
      } else if (f.form === "Director joined" || f.form === "Director left") {
        const name = text(f.name, "Name not given");
        const joined = f.form === "Director joined";
        if (joined === directors.has(name)) {
          f.flags.push(issue("check", "Director record does not add up", `${name} is recorded as having ${joined ? "joined, but was already a director" : "left, but is not listed as a director"}.`, "Shown as recorded."));
        }
        if (joined) directors.add(name); else directors.delete(name);
        addEvent(f, fy, `${name} ${joined ? "joined" : "left"} as director`, "");
      } else if (f.form === "Share allotment") {
        const shares = number(f.shares), raised = number(f.raised_inr);
        addEvent(f, fy, raised !== null ? `Raised ${money(raised)} from new shares` : "New shares issued",
          shares !== null ? `${shares.toLocaleString("en-IN")} shares issued.` : "");
      } else if (f.form === "Loan registered" || f.form === "Loan repaid") {
        const repaid = f.form === "Loan repaid";
        const lender = text(f.lender, "lender not named");
        const amount = number(f.amount_inr);
        const what = amount === null ? "A loan" : `${money(amount)} loan`;
        const event = addEvent(f, fy, repaid ? `${what} recorded as repaid` : `${what} taken`, `Lender: ${lender}.`);
        loans.push({ f, repaid, lender, amount, event, fy });
      } else if (f.form === "Annual return") {
        const about = parseFY(f.financial_year);
        const holders = number(f.shareholders);
        if (about !== null) returns.add(about);
        addEvent(f, about !== null ? about : fy, "Annual return filed", holders !== null ? `${holders.toLocaleString("en-IN")} shareholders.` : "");
      } else {
        f.flags.push(issue("fixed", "A form type we do not recognise", `Filing ${f.id} is a "${f.form}".`, "Listed it by name in the timeline."));
        addEvent(f, fy, f.form, "");
      }
    }

    /* 5. Loans: every repayment needs an earlier loan. */
    const open = loans.filter((l) => !l.repaid);
    let loanUnclear = false;
    const idNumber = (id) => Number(String(id).replace(/\D/g, "")) || null;

    for (const r of loans.filter((l) => l.repaid)) {
      const match = (l) => l.lender.toLowerCase() === r.lender.toLowerCase() && l.amount === r.amount;
      const before = open.findIndex((l) => match(l) && l.f.date && r.f.date && l.f.date <= r.f.date);
      if (before >= 0) { open.splice(before, 1); continue; }

      loanUnclear = true;
      const after = open.findIndex(match);
      let found = `A repayment to ${r.lender} is dated ${dateText(r.f.date)}, but no matching loan appears in the file.`;
      let title = "Loan repaid, but never taken";
      if (after >= 0) {
        title = "Loan repaid before it was taken";
        found = `The repayment is dated ${dateText(r.f.date)}. The loan was only registered on ${dateText(open[after].f.date)}.`;
        // Filing numbers usually rise with time, so neighbours hint at the real date.
        const mine = idNumber(r.f.id);
        const others = filings.filter((f) => f !== r.f && f.date && idNumber(f.id) !== null);
        const prev = others.filter((f) => idNumber(f.id) < mine).sort((a, b) => idNumber(b.id) - idNumber(a.id))[0];
        const next = others.filter((f) => idNumber(f.id) > mine).sort((a, b) => idNumber(a.id) - idNumber(b.id))[0];
        if (mine && prev && next && r.f.date < prev.date) {
          found += ` Its filing number, ${r.f.id}, sits between filings made on ${dateText(prev.date)} and ${dateText(next.date)}, so the date may be mistyped.`;
        }
        open.splice(after, 1);
      }
      const flag = issue("check", title, found, "Left the date as filed. Do not treat the loan as closed until you have checked the charge documents.");
      r.f.flags.push(flag);
    }

    /* 6. What is missing. */
    const accountYears = [...byYear.keys()].sort((a, b) => a - b);
    const first = incorporated ? fyOfDate(incorporated) : accountYears[0];
    const last = accountYears[accountYears.length - 1];

    if (accountYears.length) {
      // Accounts are normally due by the end of October after the year closes.
      let due = fyOfDate(today);
      while (`${due + 1}-10-31` >= today) due--;

      const gaps = [];
      for (let fy = Math.max(first, last - 100); fy < last; fy++) if (!byYear.has(fy)) gaps.push(fy);
      for (const fy of gaps) {
        yearOf(fy).flags.push(issue("check", `No accounts for ${fyName(fy)}`, "Years before and after it have accounts.", "Left the gap visible. We have not estimated any figures."));
      }
      if (due > last) {
        const range = due === last + 1 ? fyName(last + 1) : `${fyName(last + 1)} to ${fyName(due)}`;
        issue("check", `Newer accounts are not here: ${range}`, `The latest accounts in this file are for ${fyName(last)}.`, "They may be overdue, or this file may be out of date. Check the MCA record.");
      }
      // Every year needs a return, including years whose accounts are also missing.
      const noReturn = [];
      for (let fy = Math.max(first, last - 100); fy <= last; fy++) if (!returns.has(fy)) noReturn.push(fy);
      if (noReturn.length) {
        issue("check", `Annual returns not in the file for ${noReturn.length} ${noReturn.length === 1 ? "year" : "years"}`, `None for ${list(noReturn.map(fyName))}.`, "Noted only. We cannot tell whether they were never filed or are just left out.");
      }
    }

    const ordered = [...years.values()].sort((a, b) => a.start - b.start);
    for (const year of ordered) {
      year.events.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
    }
    addYearSummaries(ordered, incorporated);

    const story = {
      company: text(input.company, "Company name not given"),
      note: text(input.note, ""),
      incorporated,
      years: ordered,
      issues,
      directors: [...directors],
      loan: !loans.length ? "none" : loanUnclear ? "unclear" : open.length ? "open" : "repaid",
      loanAmount: open.reduce((sum, l) => sum + (l.amount || 0), 0),
      filingCount: filings.length,
    };
    Object.assign(story, headline(story));
    return story;
  }

  /* ---------- plain sentences ---------- */

  function percentChange(now, before) {
    const p = Math.round(((now - before) / before) * 100);
    if (p === 0) return "about the same as";
    if (p >= 200) return `${Number((now / before).toFixed(1))} times`;
    return `${p > 0 ? "up" : "down"} ${Math.abs(p)}% on`;
  }

  function addYearSummaries(years, incorporated) {
    let previous = null, everProfit = false;
    for (const year of years) {
      const a = year.accounts;
      if (!a) { year.summary = "No accounts for this year in the file."; continue; }
      const parts = [];
      if (a.revenue === null) parts.push("Revenue is not available.");
      else if (previous && !previous.partYear) {
        const change = percentChange(a.revenue, previous.accounts.revenue);
        parts.push(`Revenue ${money(a.revenue)}, ${change} ${change.endsWith("times") ? "that of " : ""}${previous.label}.`);
      } else {
        year.partYear = Boolean(incorporated && fyOfDate(incorporated) === year.start && !incorporated.endsWith("-04-01"));
        const note = year.partYear ? " in a first year of less than 12 months"
          : previous ? ", the first full year" : "";
        parts.push(`Revenue ${money(a.revenue)}${note}.`);
      }
      if (a.profit !== null) {
        const wasLoss = previous && previous.accounts.profit < 0;
        if (a.profit < 0) parts.push(`Made a loss of ${money(-a.profit)}.`);
        else if (wasLoss) parts.push(`Back to profit: ${money(a.profit)}.`);
        else parts.push(`${everProfit ? "Profit" : "First profit:"} ${money(a.profit)}.`);
        if (a.profit > 0) everProfit = true;
      }
      year.summary = parts.join(" ");
      if (a.revenue > 0) previous = year;
    }
  }

  function headline(story) {
    const withRevenue = story.years.filter((y) => y.accounts && y.accounts.revenue !== null);
    const withProfit = story.years.filter((y) => y.accounts && y.accounts.profit !== null);
    if (!withRevenue.length) {
      return { title: "No revenue figures have been filed in this data.", subtitle: "The events on record are listed below." };
    }
    // A part first year would exaggerate growth, so start from the first full year.
    let from = withRevenue[0];
    if (withRevenue.length > 2 && story.incorporated && fyOfDate(story.incorporated) === from.start) from = withRevenue[1];
    const to = withRevenue[withRevenue.length - 1];

    let title;
    if (from === to) title = `Revenue was ${money(to.accounts.revenue)} in ${to.label}.`;
    else {
      const a = from.accounts.revenue, b = to.accounts.revenue;
      const verb = b > a * 1.05 ? "grew" : b < a * 0.95 ? "fell" : "held steady,";
      title = `Revenue ${verb} from ${money(a)} to ${money(b)} between ${from.label} and ${to.label}.`;
    }

    const parts = [];
    const latest = withProfit[withProfit.length - 1];
    if (latest) {
      const p = latest.accounts.profit;
      parts.push(p < 0 ? `It lost ${money(-p)} in ${latest.label}.` : `It made ${money(p)} profit in ${latest.label}.`);
      const losses = withProfit.filter((y) => y.accounts.profit < 0).length;
      if (withProfit.length > 1) {
        parts.push(losses ? `${losses} of the ${withProfit.length} years with accounts ended in a loss.` : "No year with accounts ended in a loss.");
      }
    }
    return { title, subtitle: parts.join(" ") };
  }

  const api = { buildStory, money, dateText, parseDate, parseFY, fyOfDate, StoryError };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Story = api;
})(this);
