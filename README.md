# Team Worklog — Timesheet app (Next.js + Google Sheets + Vercel)

A public, read-and-write **team** timesheet. Anyone can **view** the logs; **adding,
editing or deleting** entries requires a passcode you set. Data lives in a Google Sheet.

The app opens on a **team roster** (a card per person with their hours, days worked and
leave). Click a person to open their full daily work-log.

- **Framework:** Next.js (App Router)
- **Database:** Google Sheets (via the Sheets API + a service account)
- **Hosting:** Vercel

---

## What you'll set up (about 20–30 min)

1. A Google Sheet with an `Entries` tab (your database) — and optionally a `Team` tab
2. A Google Cloud service account so the app can read/write the sheet
3. Environment variables
4. Deploy to Vercel

---

## Step 1 — Create the Google Sheet

1. Go to <https://sheets.google.com> and create a new spreadsheet.
2. Rename the first tab to exactly **`Entries`**.
3. In row 1, put these **7 headers** in columns A–G:

   | A  | B        | C    | D   | E     | F       | G      |
   |----|----------|------|-----|-------|---------|--------|
   | ID | Employee | Date | Day | Hours | Details | Status |

4. **Import your existing data:** File → Import → Upload → choose `entries_seed.csv`
   (included). Pick **"Append to current sheet"**. Nihal's 42 entries fill in.
5. Copy the **Sheet ID** from the URL — the long part between `/d/` and `/edit`.

### (Optional) A `Team` tab for richer member cards

If you want each person's card to show a role, project and contract start date, add a
second tab named **`Team`** with these headers in row 1:

| A    | B       | C    | D     |
|------|---------|------|-------|
| Name | Project | Role | Start |

Example rows:

```
Nihal          ZerveazyBiz   Flutter Developer   5-Feb-26
Aisha Rahman   ZerveazyBiz   Backend Engineer    1-Mar-26
```

This tab is **optional** — without it, the roster is built automatically from whoever
appears in the `Entries` tab. People with no entries yet still show up if they're listed
in `Team`.

---

## Step 2 — Create a Google Cloud service account

The app signs in to Google as a "service account" (a robot user).

1. Go to <https://console.cloud.google.com> → create a new project.
2. Enable the Sheets API: search **"Google Sheets API"** → **Enable**.
3. **APIs & Services → Credentials → Create credentials → Service account** → create it.
4. Open the service account → **Keys → Add key → Create new key → JSON**. A `.json`
   downloads — keep it secret.
5. From that JSON you need two values:
   - `client_email` → your `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key`  → your `GOOGLE_PRIVATE_KEY`
6. **Share the sheet with the robot:** open your Google Sheet → **Share** → paste the
   `client_email` → **Editor** → Send. (People forget this — without it you get
   "permission denied".)

---

## Step 3 — Run it locally (optional but recommended)

Needs [Node.js](https://nodejs.org) 18+.

```bash
npm install
cp .env.local.example .env.local
```

Fill in `.env.local`:

```
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-robot@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
GOOGLE_SHEET_ID=the_id_from_step_1
SHEET_TAB_NAME=Entries
TEAM_TAB_NAME=Team
WRITE_PASSCODE=pick-something-strong
```

> **Private key:** copy the whole value from the JSON, keep the quotes, keep the `\n`
> sequences exactly. Don't reformat it.

```bash
npm run dev
```

Open <http://localhost:3000>. Try **+ Add entry** → pick a person (or "+ New person…").

---

## Step 4 — Push to GitHub

```bash
git init
git add .
git commit -m "Team timesheet app"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/YOUR_REPO.git
git push -u origin main
```

`.env.local` is gitignored, so secrets aren't uploaded.

---

## Step 5 — Deploy to Vercel

1. <https://vercel.com> → sign in with GitHub.
2. **Add New → Project →** import your repo (Next.js auto-detected).
3. Add **Environment Variables** (same values as `.env.local`):
   `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEET_ID`,
   `SHEET_TAB_NAME` = `Entries`, `TEAM_TAB_NAME` = `Team`, `WRITE_PASSCODE`.
   - For `GOOGLE_PRIVATE_KEY`, paste it exactly with the `\n` sequences. If the live site
     errors on credentials, this value is almost always the cause.
4. **Deploy.** You'll get a live URL in ~1 minute. Every `git push` redeploys.

---

## Adding team members

Two ways:
- **In the app:** click **+ Add entry → Employee → + New person…**, type the name, save.
  The new person's card appears on the roster.
- **In the sheet:** add rows in `Entries` with a new name in the `Employee` column (and,
  if you use it, add them to the `Team` tab too).

---

## Good to know

- **Google Sheets is a light database.** Great for a team timesheet. Not built for heavy
  traffic or thousands of writes per minute.
- **Columns matter.** `Entries` is read as A–G: `ID, Employee, Date, Day, Hours, Details,
  Status`. Don't reorder them.
- **Status values** the UI understands: `Working`, `Weekly Off`, `Annual Leave`,
  `Sick Leave`, `Public Holiday`. Put a number in `Hours` for `Working`; leave it blank
  otherwise.
- **One shared passcode** currently gates all edits. If you later want each person to edit
  only their own log, that's a per-user login — a bigger change I can help add.

---

## Project structure

```
timesheet-app/
├── app/
│   ├── layout.js          fonts + page shell
│   ├── globals.css        the whole design system (roster + log)
│   ├── page.js            roster view + per-person log + add/edit form
│   └── api/entries/route.js   reads/writes the sheet (GET/POST/PUT/DELETE)
├── lib/sheets.js          Google Sheets connection + team helpers
├── entries_seed.csv       Nihal's 42 entries (with Employee column), ready to import
├── .env.local.example     copy to .env.local and fill in
└── README.md
```
