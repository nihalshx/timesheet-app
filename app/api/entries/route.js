import { NextResponse } from "next/server";
import { getEntries, addEntry, updateEntry, deleteEntry, getTeam } from "@/lib/sheets";

export const dynamic = "force-dynamic";

function checkPasscode(req, body) {
  const expected = process.env.WRITE_PASSCODE || "";
  const given = req.headers.get("x-passcode") || (body && body.passcode) || "";
  return expected.length > 0 && given === expected;
}

export async function GET() {
  try {
    const [entries, team] = await Promise.all([getEntries(), getTeam()]);
    return NextResponse.json({ entries, team });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    if (!checkPasscode(req, body)) {
      return NextResponse.json({ error: "Wrong passcode." }, { status: 401 });
    }
    if (!body.employee) {
      return NextResponse.json({ error: "Employee is required." }, { status: 400 });
    }
    if (!body.date) {
      return NextResponse.json({ error: "Date is required." }, { status: 400 });
    }
    const saved = await addEntry(body);
    return NextResponse.json({ entry: saved });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const body = await req.json();
    if (!checkPasscode(req, body)) {
      return NextResponse.json({ error: "Wrong passcode." }, { status: 401 });
    }
    if (!body.id) {
      return NextResponse.json({ error: "Missing id." }, { status: 400 });
    }
    const saved = await updateEntry(body.id, body);
    return NextResponse.json({ entry: saved });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const body = await req.json();
    if (!checkPasscode(req, body)) {
      return NextResponse.json({ error: "Wrong passcode." }, { status: 401 });
    }
    if (!body.id) {
      return NextResponse.json({ error: "Missing id." }, { status: 400 });
    }
    await deleteEntry(body.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
