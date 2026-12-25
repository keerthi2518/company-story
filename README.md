# Company story

Turns a company's filings into a one-minute story: what happened each year, how revenue and profit changed, and what in the data needs checking. The sample company and all its figures are made up.

Plain HTML, CSS and JavaScript. No build step and no libraries.

## Run it

    python3 -m http.server      # then open http://localhost:8000
    node --test story.test.js

A server is needed because the page fetches `filings.json`.

## Files

| File | What it does |
|---|---|
| `story.js` | Cleans the filings and writes the sentences. No page code. |
| `app.js` | Draws the page and handles file input. |
| `styles.css` | Layout for laptop and phone. |
| `story.test.js` | Checks each data problem and bad input. |
| `broken.json`, `no-filings.json` | Bad input to try with "Open another file". |

## Problems in the data

| Problem | What the page does |
|---|---|
| Filing S1081 listed twice, one with a DD/MM/YYYY date | Counts it once |
| Rupees, lakhs and crores mixed | Converts all to rupees |
| FY 2021-22 filed, then revised | Uses the later figures and shows the change |
| FY 2023-24 says lakhs but is about 100 times too small | Reads it as crores, marks it, asks the reader to confirm |
| Loan repaid (June 2019) before it was registered (January 2020) | Keeps the date, marks the loan as needing a check |
| No accounts for FY 2020-21 | Shows the gap, estimates nothing |
| No FY 2025-26 accounts (as of December 2026) | Says they may be overdue or the file may be old |
| Annual returns missing for six years | Lists the years |

## Choices and limits

- "Fixed" means safe to handle automatically. "Please check" means a person should confirm it.
- The unit correction applies only when a year is over 30 times different from its neighbours and a unit change explains it.
- Events are placed by filing date, which may differ from the date they happened.
- Due dates are approximate (end of October) and ignore extensions.
- The headline starts from the first full year when there is enough data.
