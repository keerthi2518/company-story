const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { buildStory, StoryError } = require("./story.js");

const sample = fs.readFileSync(path.join(__dirname, "filings.json"), "utf8");
const story = buildStory(sample, { today: "2026-12-24" });
const year = (start) => story.years.find((y) => y.start === start);
const has = (words) => story.issues.some((i) => `${i.title} ${i.found}`.includes(words));
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1, `${actual} != ${expected}`);

test("counts the duplicate filing once", () => {
  assert.strictEqual(story.filingCount, 18);
  assert.ok(has("S1081 appears 2 times"));
});
test("converts rupees, lakhs and crores", () => {
  near(year(2016).accounts.revenue, 1840000);
  near(year(2017).accounts.revenue, 9640000);
  near(year(2022).accounts.revenue, 63800000);
});
test("uses the revised accounts", () => near(year(2021).accounts.revenue, 41290000));
test("corrects the mislabelled unit in FY 2023-24", () => {
  near(year(2023).accounts.revenue, 89100000);
  near(year(2023).accounts.profit, 7700000);
  assert.ok(year(2023).accounts.corrected);
});
test("does not correct any other year", () => {
  assert.deepStrictEqual(story.years.filter((y) => y.accounts?.corrected).map((y) => y.start), [2023]);
});
test("flags the loan repaid before it was taken", () => {
  assert.ok(has("repayment is dated 30 Jun 2019"));
  assert.strictEqual(story.loan, "unclear");
});
test("flags missing and late-arriving years", () => {
  assert.ok(has("No accounts for FY 2020-21"));
  assert.ok(has("FY 2025-26"));
  assert.ok(has("Annual returns not in the file for 6 years"));
});
test("tracks who is a director now", () => assert.deepStrictEqual(story.directors, ["Meera Joshi", "Farah Khan"]));

test("explains unusable input", () => {
  for (const bad of ["", "   ", "{oops", "[]", "{}", '{"filings":[]}', '{"filings":[null]}', "null", "42"]) {
    assert.throws(() => buildStory(bad), StoryError, `input: ${bad}`);
  }
});
test("survives odd values", () => {
  const odd = buildStory({ filings: [
    { form: "Accounts", financial_year: "2020-21", unit: "dollars", revenue: 1, profit: 1, filed: "2021-10-01" },
    { form: "Accounts", financial_year: "2021-22", unit: "lakhs", revenue: "abc", profit: null, filed: "31/02/2022" },
    { form: "Mystery", filed: "2022-05-01" },
    { form: "Loan repaid", filed: "2022-05-01" },
  ] }, { today: "2023-01-01" });
  assert.ok(odd.issues.length >= 5);
});
