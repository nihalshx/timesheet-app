# Worklog — Timesheet app (Next.js + Google Sheets + Vercel)

A public, read-and-write daily work-log. Anyone can **view** the log; **adding, editing
or deleting** entries requires a passcode you set. Your data lives in a Google Sheet.

- **Framework:** Next.js (App Router)
- **Database:** Google Sheets (via the Sheets API + a service account)
- **Hosting:** Vercel

---

## What you'll set up (about 20–30 min)

1. A Google Sheet with an `Entries` tab (your database)
2. A Google Cloud service account so the app can read/write the sheet
3. Environment variables
4. Deploy to Vercel

Follow the steps in order.

---

## Step 1 — Create the Google Sheet

1. Go to <https://sheets.google.com> and create a new spreadsheet.
2. Rename the first tab to exactly **`Entries`** (bottom-left tab name).
3. In row 1, put these headers in columns A–F:

   | A  | B    | C   | D     | E       | F      |
   |----|------|-----|-------|---------|--------|
   | ID | Date | Day | Hours | Details | Status |

4. **Import your existing data:** File → Import → Upload → choose `entries_seed.csv`
   (included in this project). Pick **"Append to current sheet"**. Your 42 existing
   entries will fill in under the header.
5. Copy the **Sheet ID** from the URL — it's the long part between `/d/` and `/edit`:
   `https://docs.google.com/spreadsheets/d/`**`THIS_IS_THE_ID`**`/edit`

---

## Step 2 — Create a Google Cloud service account

The app signs in to Google as a "service account" (a robot user).

1. Go to <https://console.cloud.google.com> and create a new project (top bar → New Project).
2. Enable the Sheets API: search **"Google Sheets API"** → **Enable**.
3. Left menu → **APIs & Services → Credentials → Create credentials → Service account**.
   Give it any name → Create → Done.
4. Click the new service account → **Keys** tab → **Add key → Create new key → JSON**.
   A `.json` file downloads. Keep it safe — it's a secret.
5. Open that JSON file. You'll need two values from it:
   - `client_email`  → this is your `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key`   → this is your `GOOGLE_PRIVATE_KEY`
6. **Share the sheet with the robot:** open your Google Sheet → **Share** → paste the
   `client_email` address → give it **Editor** access → Send. (This is the step people
   forget — without it you'll get "permission denied".)

---

## Step 3 — Run it on your computer (optional but recommended)

You need [Node.js](https://nodejs.org) 18+ installed.

```bash
npm install
cp .env.local.example .env.local
```

Open `.env.local` and fill in the values:

```
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-robot@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...long...key...\n-----END PRIVATE KEY-----\n"
GOOGLE_SHEET_ID=the_id_from_step_1
SHEET_TAB_NAME=Entries
WRITE_PASSCODE=pick-something-strong
```

> **About the private key:** copy the whole `private_key` value from the JSON, keep the
> surrounding quotes, and keep the `\n` sequences exactly as they are. Don't reformat it.

Then start it:

```bash
npm run dev
```

Open <http://localhost:3000>. You should see your log. Try **+ Add entry** using your passcode.

---

## Step 4 — Put the code on GitHub

1. Create an empty repo on <https://github.com>.
2. In this folder:

```bash
git init
git add .
git commit -m "Timesheet app"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/YOUR_REPO.git
git push -u origin main
```

`.env.local` is gitignored, so your secrets won't be uploaded — good.

---

## Step 5 — Deploy to Vercel

1. Go to <https://vercel.com>, sign in with GitHub.
2. **Add New → Project →** import your repo. Vercel auto-detects Next.js — leave defaults.
3. Before deploying, open **Environment Variables** and add the same four/five values from
   your `.env.local`:
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `GOOGLE_PRIVATE_KEY`  ← paste the key **with** the `\n` sequences, no quotes needed in
     Vercel's box. If your live site later errors on the key, that's almost always this
     value — re-paste it exactly as it appears in the JSON.
   - `GOOGLE_SHEET_ID`
   - `SHEET_TAB_NAME` = `Entries`
   - `WRITE_PASSCODE` = your passcode
4. **Deploy.** In ~1 minute you'll get a live URL like `your-app.vercel.app`.

Every future `git push` redeploys automatically.

---

## Changing the passcode

Update `WRITE_PASSCODE` in Vercel (Settings → Environment Variables) and redeploy. To make
editing fully open to anyone, you can remove the passcode check — but on a public site that
means anyone can change your data, so it isn't recommended.

---

## Good to know

- **Google Sheets is a light database.** Great for a personal timesheet or small team tool.
  It's not built for heavy traffic or thousands of writes per minute.
- **Columns matter.** The app reads columns A–F in the order `ID, Date, Day, Hours, Details,
  Status`. Don't reorder them. You can still edit values directly in the sheet.
- **Status values** the UI understands: `Working`, `Weekly Off`, `Annual Leave`,
  `Sick Leave`, `Public Holiday`. For `Working`, put a number in `Hours`; leave `Hours`
  blank for the others.
- **Adding months** is just adding rows — either in the app or straight in the sheet.

---

## Project structure

```
timesheet-app/
├── app/
│   ├── layout.js          fonts + page shell
│   ├── globals.css        the whole design system
│   ├── page.js            the viewer + add/edit form
│   └── api/entries/route.js   reads/writes the sheet (GET/POST/PUT/DELETE)
├── lib/sheets.js          Google Sheets connection + helpers
├── entries_seed.csv       your existing 42 entries, ready to import
├── .env.local.example     copy to .env.local and fill in
└── README.md
```
