import { type NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store';
import type { ApiResponse, User } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, email, password, confirmPassword } = body;

    if (!username || !email || !password || !confirmPassword) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '所有字段都是必填的' },
        { status: 400 }
      );
    }

    if (username.length < 3 || username.length > 20) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '用户名长度必须在3-20个字符之间' },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '邮箱格式不正确' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '密码长度至少为6个字符' },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '两次输入的密码不一致' },
        { status: 400 }
      );
    }

    if (db.getUserByUsername(username)) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '用户名已存在' },
        { status: 400 }
      );
    }

    if (db.getUserByEmail(email)) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '邮箱已被注册' },
        { status: 400 }
      );
    }

    const newUser: User = {
      id: Date.now().toString(),
      username,
      email,
      role: 'user',
      createdAt: new Date().toISOString(),
    };

    db.addUser(newUser, password);

    return NextResponse.json<ApiResponse<User>>(
      { success: true, data: newUser, message: '注册成功' },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '注册失败' },
      { status: 500 }
    );
  }
}
