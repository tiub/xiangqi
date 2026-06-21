import { NextRequest, NextResponse } from 'next/server';
import { authenticateOwner, createOwner } from '@/lib/auth/password';
import { getOwnerSession } from '@/lib/auth/session';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, username, password } = body;

    if (action === 'check') {
      const session = await getOwnerSession();
      if (session) {
        return NextResponse.json({ success: true, user: session });
      }
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    if (action === 'login') {
      if (!username || !password) {
        return NextResponse.json({ error: '缺少用户名或密码' }, { status: 400 });
      }
      const result = await authenticateOwner(username, password);
      if (!result.success) {
        return NextResponse.json({ error: '用户名或密码错误' }, { status: 401 });
      }
      const response = NextResponse.json({ success: true, user: result.user });
      response.cookies.set('xiangqi_session', JSON.stringify(result.user), {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      });
      return response;
    }

    if (action === 'setup') {
      const user = await createOwner(username, password);
      const response = NextResponse.json({ success: true, user });
      response.cookies.set('xiangqi_session', JSON.stringify(user), {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      });
      return response;
    }

    return NextResponse.json({ error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('Auth error:', error);
    return NextResponse.json({ error: '服务器内部错误' }, { status: 500 });
  }
}
