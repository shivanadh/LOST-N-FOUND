import { NextResponse } from "next/server";
import { getRequestSession, toPublicUserDto } from "@/lib/api-auth";
import { readDatabase } from "@/lib/store";

export async function GET() {
  const session = await getRequestSession();
  if (!session) {
    return NextResponse.json({ user: null });
  }
  const db = readDatabase();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    return NextResponse.json({ user: null });
  }
  return NextResponse.json({ user: toPublicUserDto(user) });
}
