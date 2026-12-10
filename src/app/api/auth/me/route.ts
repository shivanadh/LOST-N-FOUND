import { NextResponse } from "next/server";
import { getRequestSession } from "@/lib/api-auth";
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
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department: user.department,
      studentId: user.studentId,
    },
  });
}
