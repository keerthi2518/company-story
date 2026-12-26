# FileSure Take-Home Project -- AI Chat

> Conversation record for the FileSure company-story dashboard
> assignment. This Markdown file records the project discussion in this
> ChatGPT conversation. It is not an official platform-generated export.

## User

# A company's story

Thank you for applying to FileSure. This is your take-home project: one
task, about 3 hours.

FileSure (filesure.in) holds the official records of every Indian
company and LLP: master data, directors, financials, filings and the
original MCA documents. A small team builds it with the best AI tools
available.

The task is to build a page that turns one made-up company's filings
into a story a business owner understands in a minute. It should show
what happened year by year, show revenue and profit changes, identify
problems hidden in the data and explain how they were handled, and work
on phones and laptops.

The supplied JSON describes Tarangini Packaging Private Limited and
includes incorporation, accounts, annual returns, share allotment, loan,
director changes, duplicate accounts, revised accounts, mixed units,
unusual financial values and inconsistent dates.

Submission requirements: 1. Public live page. 2. Public GitHub
repository. 3. Full AI chats, shared and saved as files in an `ai-chats`
folder. 4. Video of up to 10 minutes showing screen, face and voice, the
working page, a design decision, code walkthrough, and an AI mistake
that was caught.

Deadline: Saturday, 26 December at 11:59 pm India time.

## Assistant

The assignment is to build a professional company financial story
dashboard. Recommended React + Vite + CSS + Recharts.

Important data issues identified: - Duplicate filing S1081. - Mixed date
formats. - Revised FY 2021-22 accounts. - Loan repayment dated before
loan registration. - Missing FY 2020-21 accounts. - Unusually low FY
2023-24 revenue. - Mixed financial units requiring normalization.

All financial figures should be converted to a common unit before
calculations. Revised FY 2021-22 figures should be used for the main
chart while preserving the original filing in the history. Suspicious
values must be flagged, not silently changed.

The four required deliverables are a public live website, public GitHub
repository, AI chat links and saved chat files, and a demonstration
video.

## User

yes

## Assistant

Suggested building a responsive React + Vite dashboard from scratch,
with company overview, financial cards, revenue/profit chart, company
timeline, data-quality alerts and filing history.

The proposed project structure includes: - `public/filings.json` -
`src/components/` for Header, CompanyOverview, FinancialCards,
FinancialChart, CompanyTimeline, DataQuality and FilingHistory -
`src/utils/processFilings.js` - `src/App.jsx`, `src/App.css`,
`src/main.jsx` - `ai-chats/` - `README.md`

Initial setup commands:

``` bash
npm create vite@latest filesure-dashboard -- --template react
cd filesure-dashboard
npm install
npm install recharts lucide-react
npm run dev
```

The JSON file should be downloaded from the assignment and saved as
`public/filings.json`.

The application should validate duplicate records, normalize dates, use
revised accounts, convert rupees/lakhs/crores, show missing years as
gaps, flag loan chronology and unusual revenue changes, and handle
invalid or empty input.

The suggested build sequence is: 1. Install Node.js, VS Code and Git. 2.
Create the React/Vite project. 3. Add the JSON source file. 4. Implement
data processing and validation. 5. Build dashboard components. 6. Add
charts and timeline. 7. Add data-quality alerts. 8. Test desktop and
mobile. 9. Upload to GitHub. 10. Deploy using Vercel. 11. Save AI chats.
12. Record the demonstration video.

## User

give me step to step process to me

## Assistant

A step-by-step guide was provided for: - Installing Node.js, VS Code and
Git. - Checking `node -v` and `npm -v`. - Creating the Vite React
project and installing Recharts and Lucide React. - Creating the project
folder structure. - Downloading and placing `filings.json` in
`public/`. - Processing and validating the filing data. - Building the
dashboard UI, charts, timeline, data-quality section and filing
history. - Testing empty, invalid and long data inputs. - Pushing the
project to a public GitHub repository. - Deploying the project on
Vercel. - Saving AI conversations in `ai-chats/`. - Recording a video
under 10 minutes.

The financial data table (all figures in lakhs) was identified as:

  Financial year     Revenue    Profit
  ---------------- --------- ---------
  2016-17              18.40     -3.10
  2017-18              96.40      4.10
  2018-19             214.70     18.20
  2019-20             198.30    -22.60
  2020-21            Missing   Missing
  2021-22             412.90     29.80
  2022-23             638.00     54.00
  2023-24               8.91      0.77
  2024-25            1124.60    102.30

## User

give me prompt for this all steps and i give to vs studio

## Assistant

A master prompt was provided for a VS Code AI coding assistant in Agent
Mode. It instructs the assistant to: - Build the complete FileSure
dashboard using React, Vite, JavaScript, CSS, Recharts and Lucide
React. - Load `public/filings.json` dynamically. - Create a
professional, responsive financial SaaS interface. - Build company
overview, financial cards, financial charts, company timeline,
data-quality observations and searchable filing history. - Detect
duplicate S1081, normalize date formats, prioritize revised filing
S1171, convert mixed units, show missing FY 2020-21, flag the loan
chronology inconsistency and flag the FY 2023-24 revenue decline. -
Preserve source records and never invent or silently correct data. -
Handle loading, empty, invalid and unexpected data. - Test calculations
and responsive layouts. - Prepare README, `.gitignore`, GitHub and
Vercel deployment. - Work directly in the opened VS Code project, create
actual files, run the app and production build, and fix errors.

Four follow-up prompts were also supplied: 1. Audit financial accuracy
against the JSON. 2. Improve the UI design without removing
functionality. 3. Test the app, build and edge cases. 4. Prepare GitHub
and Vercel deployment.

## User

dd your chat as a Markdown file

There's no `ai-chats` folder yet, and the PDF doesn't count.

1.  In Chrome, install a Claude chat-export extension that saves
    Markdown. Check its reviews and permissions first.
2.  Open this chat and export it.
3.  On your computer, create a folder named `ai-chats` and move the
    `.md` file into it.
4.  In GitHub, click Add file → Upload files, drag the whole folder in,
    and Commit changes.

## Assistant

This Markdown file has been prepared as a record of the FileSure project
discussion in this conversation. Save it inside the repository's
`ai-chats/` folder and commit it to GitHub.

**Important:** This is a prepared conversation record, not an official
ChatGPT export. Check it against the actual chat before submitting,
because the employer asks for full, unedited AI conversations. Use
ChatGPT's own sharing/export options if available to obtain the complete
original conversation.
