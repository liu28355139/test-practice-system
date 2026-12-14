import { type NextRequest, NextResponse } from 'next/server';
import { testCaseStore } from '@/lib/test-case-store';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const tc = testCaseStore.getById(id);
  if (!tc) return NextResponse.json({ success: false, error: '用例不存在' }, { status: 404 });
  return NextResponse.json({ success: true, data: tc });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const tc = testCaseStore.getById(id);
  if (!tc) return NextResponse.json({ success: false, error: '用例不存在' }, { status: 404 });

  try {
    const body = await req.json();
    const updated = testCaseStore.update(id, body);
    return NextResponse.json({ success: true, data: updated });
  } catch {
    return NextResponse.json({ success: false, error: '更新失败' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const deleted = testCaseStore.delete(id);
  if (!deleted) return NextResponse.json({ success: false, error: '用例不存在' }, { status: 404 });
  return NextResponse.json({ success: true, message: '已删除' });
}
