import { type NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store';
import type { ApiResponse, User } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password } = body;

    if (!username || !password) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '用户名和密码不能为空' },
        { status: 400 }
      );
    }

    const user = db.getUserByUsername(username);
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '用户不存在' },
        { status: 401 }
      );
    }

    if (!db.validatePassword(username, password)) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '密码错误' },
        { status: 401 }
      );
    }

    return NextResponse.json<ApiResponse<User>>(
      { success: true, data: user, message: '登录成功' },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '登录失败' },
      { status: 500 }
    );
  }
}
