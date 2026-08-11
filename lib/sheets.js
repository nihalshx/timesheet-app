import { google } from "googleapis";

const TAB = process.env.SHEET_TAB_NAME || "Entries";
const SHEET_ID = process.env.GOOGLE_SHEET_ID;

// Column order in the sheet: A=ID, B=Date, C=Day, D=Hours, E=Details, F=Status
const HEADER = ["ID", "Date", "Day", "Hours", "Details", "Status"];

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  // Vercel/most hosts store the key with literal "\n" — turn those back into real newlines.
  const key = (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n");

  if (!email || !key || !SHEET_ID) {
    throw new Error(
      "Missing Google credentials. Check GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY and GOOGLE_SHEET_ID."
    );
  }

  return new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

function client() {
  return google.sheets({ version: "v4", auth: getAuth() });
}

function rowToEntry(row) {
  return {
    id: row[0] ?? "",
    date: row[1] ?? "",
    day: row[2] ?? "",
    hours: row[3] ?? "",
    details: row[4] ?? "",
    status: row[5] ?? "",
  };
}

// Read every data row (skips the header row).
export async function getEntries() {
  const sheets = client();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${TAB}!A2:F`,
  });
  const rows = res.data.values || [];
  return rows
    .filter((r) => r.length && (r[0] || r[1]))
    .map(rowToEntry)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// Append a new row.
export async function addEntry(entry) {
  const sheets = client();
  const id = entry.id || String(Date.now());
  const values = [[
    id,
    entry.date || "",
    entry.day || "",
    entry.hours ?? "",
    entry.details || "",
    entry.status || "Working",
  ]];
  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${TAB}!A:F`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values },
  });
  return { ...entry, id };
}

// Find the 1-based sheet row number for a given ID (accounts for header at row 1).
async function findRowNumber(sheets, id) {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${TAB}!A2:A`,
  });
  const ids = (res.data.values || []).map((r) => r[0]);
  const idx = ids.findIndex((v) => String(v) === String(id));
  return idx === -1 ? -1 : idx + 2; // +2: header row + 1-based indexing
}

// Update an existing row by ID.
export async function updateEntry(id, entry) {
  const sheets = client();
  const rowNum = await findRowNumber(sheets, id);
  if (rowNum === -1) throw new Error("Entry not found");
  const values = [[
    id,
    entry.date || "",
    entry.day || "",
    entry.hours ?? "",
    entry.details || "",
    entry.status || "Working",
  ]];
  await sheets.spreadsheets.values.update({
    spreadsheetId: SHEET_ID,
    range: `${TAB}!A${rowNum}:F${rowNum}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values },
  });
  return { ...entry, id };
}

// Delete a row by ID.
export async function deleteEntry(id) {
  const sheets = client();
  const rowNum = await findRowNumber(sheets, id);
  if (rowNum === -1) throw new Error("Entry not found");

  // Need the numeric sheetId of the tab for a structural delete.
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
  const tab = meta.data.sheets.find((s) => s.properties.title === TAB);
  const sheetId = tab.properties.sheetId;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SHEET_ID,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: "ROWS",
              startIndex: rowNum - 1, // 0-based, inclusive
              endIndex: rowNum, // exclusive
            },
          },
        },
      ],
    },
  });
  return { id };
}

export { HEADER };
