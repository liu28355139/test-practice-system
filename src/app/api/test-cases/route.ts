import { NextResponse } from 'next/server';
import { testCaseStore } from '@/lib/test-case-store';
import type { TestCase } from '@/types/test-case';

export async function GET() {
  const cases = testCaseStore.getAll();
  return NextResponse.json({ success: true, data: cases });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, description, method, path, headers, body: reqBody, assertions, enabled } = body;

    if (!name || !method || !path) {
      return NextResponse.json({ success: false, error: '名称、方法、路径为必填' }, { status: 400 });
    }

    const tc: TestCase = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name,
      description: description || '',
      method,
      path,
      headers: headers || {},
      body: reqBody || '',
      assertions: assertions || [],
      enabled: enabled !== false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    testCaseStore.add(tc);
    return NextResponse.json({ success: true, data: tc }, { status: 201 });
  } catch {
    return NextResponse.json({ success: false, error: '创建失败' }, { status: 500 });
  }
}
