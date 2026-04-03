import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "");

    if (!username || !password) {
      return NextResponse.json({ ok: false, message: "Username and password are required" }, { status: 400 });
    }

    // In this demo, accept any non-empty credentials that pass client-side validation.
    return NextResponse.json({ ok: true, username });
  } catch (e: any) {
    return NextResponse.json({ ok: false, message: e?.message ?? "Login failed" }, { status: 500 });
  }
}

