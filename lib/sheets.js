import { google } from "googleapis";

const TAB = process.env.SHEET_TAB_NAME || "Entries";
const TEAM_TAB = process.env.TEAM_TAB_NAME || "Team";
const SHEET_ID = process.env.GOOGLE_SHEET_ID;

// Entries columns: A=ID, B=Employee, C=Date, D=Day, E=Hours, F=Details, G=Status
const HEADER = ["ID", "Employee", "Date", "Day", "Hours", "Details", "Status"];

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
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
    employee: row[1] ?? "",
    date: row[2] ?? "",
    day: row[3] ?? "",
    hours: row[4] ?? "",
    details: row[5] ?? "",
    status: row[6] ?? "",
  };
}

function entryToRow(entry) {
  return [
    entry.id || String(Date.now()),
    entry.employee || "",
    entry.date || "",
    entry.day || "",
    entry.hours ?? "",
    entry.details || "",
    entry.status || "Working",
  ];
}

// Read every data row (skips the header row).
export async function getEntries() {
  const sheets = client();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${TAB}!A2:G`,
  });
  const rows = res.data.values || [];
  return rows
    .filter((r) => r.length && (r[0] || r[2]))
    .map(rowToEntry)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// Optional Team tab: Name | Project | Role | Start. Returns [] if the tab is absent.
export async function getTeam() {
  const sheets = client();
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: `${TEAM_TAB}!A2:D`,
    });
    const rows = res.data.values || [];
    return rows
      .filter((r) => r[0])
      .map((r) => ({
        name: r[0] ?? "",
        project: r[1] ?? "",
        role: r[2] ?? "",
        start: r[3] ?? "",
      }));
  } catch {
    return [];
  }
}

export async function addEntry(entry) {
  const sheets = client();
  const row = entryToRow(entry);
  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${TAB}!A:G`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [row] },
  });
  return { ...entry, id: row[0] };
}

async function findRowNumber(sheets, id) {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${TAB}!A2:A`,
  });
  const ids = (res.data.values || []).map((r) => r[0]);
  const idx = ids.findIndex((v) => String(v) === String(id));
  return idx === -1 ? -1 : idx + 2;
}

export async function updateEntry(id, entry) {
  const sheets = client();
  const rowNum = await findRowNumber(sheets, id);
  if (rowNum === -1) throw new Error("Entry not found");
  const row = entryToRow({ ...entry, id });
  await sheets.spreadsheets.values.update({
    spreadsheetId: SHEET_ID,
    range: `${TAB}!A${rowNum}:G${rowNum}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row] },
  });
  return { ...entry, id };
}

export async function deleteEntry(id) {
  const sheets = client();
  const rowNum = await findRowNumber(sheets, id);
  if (rowNum === -1) throw new Error("Entry not found");
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
  const tab = meta.data.sheets.find((s) => s.properties.title === TAB);
  const sheetId = tab.properties.sheetId;
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SHEET_ID,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: { sheetId, dimension: "ROWS", startIndex: rowNum - 1, endIndex: rowNum },
          },
        },
      ],
    },
  });
  return { id };
}

export { HEADER };
