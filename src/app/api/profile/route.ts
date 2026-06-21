import { NextResponse } from 'next/server';
import { getOwnerSession } from '@/lib/auth/session';
import { getUserProfile, ensureProfileExists } from '@/lib/ai/profile-engine';

export async function GET() {
  const session = await getOwnerSession();
  if (!session) return NextResponse.json({ error: '未授权' }, { status: 401 });

  await ensureProfileExists(session.id);
  const profile = await getUserProfile(session.id);

  if (!profile) {
    return NextResponse.json({ error: '画像不存在' }, { status: 404 });
  }

  return NextResponse.json({
    profile: profile.profile,
    evolutionLog: profile.evolutionLog,
  });
}
