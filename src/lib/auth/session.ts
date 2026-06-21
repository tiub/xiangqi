import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export interface SessionUser {
  id: string;
  username: string;
}

export async function getOwnerSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('xiangqi_session');
  if (!sessionCookie?.value) return null;

  try {
    const session = JSON.parse(sessionCookie.value) as SessionUser;
    const result = await db.select({ id: users.id, username: users.username })
      .from(users)
      .where(eq(users.id, session.id))
      .limit(1);
    if (result.length === 0) return null;
    return session;
  } catch {
    return null;
  }
}
