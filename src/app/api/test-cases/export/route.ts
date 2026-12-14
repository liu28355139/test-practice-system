import { NextResponse } from 'next/server';
import { testCaseStore } from '@/lib/test-case-store';
import { exportToPytest } from '@/lib/pytest-exporter';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const caseIds: string[] | undefined = body.caseIds;

    let cases = testCaseStore.getAll();
    if (caseIds && caseIds.length > 0) {
      cases = cases.filter((c) => caseIds.includes(c.id));
    }

    const pythonCode = exportToPytest(cases);

    return new NextResponse(pythonCode, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="test_exported_${Date.now()}.py"`,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : '导出失败' },
      { status: 500 }
    );
  }
}
