import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function authenticateOwner(
  username: string,
  password: string
): Promise<{ success: true; user: { id: string; username: string } } | { success: false }> {
  const result = await db.select({ id: users.id, username: users.username, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (result.length === 0) return { success: false };

  const valid = await verifyPassword(password, result[0].passwordHash);
  if (!valid) return { success: false };

  return { success: true, user: { id: result[0].id, username: result[0].username } };
}

export async function createOwner(
  username: string,
  password: string
): Promise<{ id: string; username: string }> {
  const passwordHash = await hashPassword(password);
  const [user] = await db.insert(users).values({
    id: crypto.randomUUID(),
    username,
    passwordHash,
    themeId: 'morning-light',
  }).returning({ id: users.id, username: users.username });
  return user;
}
