import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params;

  const result = await db.select({
    id: users.id,
    username: users.username,
    themeId: users.themeId,
  }).from(users).where(eq(users.username, username)).limit(1);

  if (result.length === 0) {
    return NextResponse.json({ error: '用户不存在' }, { status: 404 });
  }

  return NextResponse.json(result[0]);
}
