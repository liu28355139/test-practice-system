import { type NextRequest, NextResponse } from 'next/server';
import { testCaseStore } from '@/lib/test-case-store';
import { executeTestCase } from '@/lib/test-runner';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const tc = testCaseStore.getById(id);
  if (!tc) return NextResponse.json({ success: false, error: '用例不存在' }, { status: 404 });

  try {
    const result = await executeTestCase(tc);
    return NextResponse.json({ success: true, data: result });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : '执行失败' },
      { status: 500 }
    );
  }
}
