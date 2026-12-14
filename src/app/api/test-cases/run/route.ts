import { NextResponse } from 'next/server';
import { testCaseStore } from '@/lib/test-case-store';
import { executeTestCase } from '@/lib/test-runner';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const caseIds: string[] | undefined = body.caseIds;

    let cases = testCaseStore.getAll().filter((c) => c.enabled);
    if (caseIds && caseIds.length > 0) {
      cases = cases.filter((c) => caseIds.includes(c.id));
    }

    const start = performance.now();
    const results = await Promise.all(cases.map(executeTestCase));
    const totalDuration = Math.round(performance.now() - start);

    const passed = results.filter((r) => r.passed).length;

    return NextResponse.json({
      success: true,
      data: {
        total: results.length,
        passed,
        failed: results.length - passed,
        duration: totalDuration,
        results,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : '执行失败' },
      { status: 500 }
    );
  }
}
