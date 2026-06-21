import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { createOwner } from '@/lib/auth/password';

// GET: 检查是否已完成初始设置
export async function GET() {
  const result = await db.select({ id: users.id }).from(users).limit(1);
  return NextResponse.json({ hasUsers: result.length > 0 });
}

// POST: 执行首次设置
export async function POST(request: NextRequest) {
  const hasUsers = await db.select({ id: users.id }).from(users).limit(1);
  if (hasUsers.length > 0) {
    return NextResponse.json({ error: '已经初始化过了' }, { status: 400 });
  }

  const body = await request.json();
  const { username, password } = body;

  if (!username || !password) {
    return NextResponse.json({ error: '缺少用户名或密码' }, { status: 400 });
  }

  if (username.length < 2 || username.length > 30) {
    return NextResponse.json({ error: '用户名需2-30个字符' }, { status: 400 });
  }

  if (password.length < 4) {
    return NextResponse.json({ error: '密码至少4个字符' }, { status: 400 });
  }

  try {
    const user = await createOwner(username, password);
    const response = NextResponse.json({ success: true, user });
    response.cookies.set('xiangqi_session', JSON.stringify(user), {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });
    return response;
  } catch (error: any) {
    if (error?.code === '23505') {
      return NextResponse.json({ error: '用户名已被使用' }, { status: 409 });
    }
    throw error;
  }
}
