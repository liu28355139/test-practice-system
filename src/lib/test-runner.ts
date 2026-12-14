import type { TestCase, TestRunResult, AssertionResult } from '@/types/test-case';

/** 简单的 JSONPath 取值，支持 $.success、$.data.items[0].name 等 */
function jsonPathGet(obj: unknown, expr: string): unknown {
  if (!expr.startsWith('$.')) return undefined;
  const parts = expr.slice(2).split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current == null) return undefined;
    // 处理数组索引 [0]
    const bracketMatch = part.match(/^(.+?)\[(\d+)\]$/);
    if (bracketMatch) {
      const key = bracketMatch[1];
      const idx = parseInt(bracketMatch[2]);
      current = (current as Record<string, unknown>)[key];
      if (Array.isArray(current)) current = current[idx];
    } else {
      current = (current as Record<string, unknown>)[part];
    }
  }
  return current;
}

/** 执行单条断言 */
function evaluateAssertion(
  assertion: TestCase['assertions'][0],
  statusCode: number,
  responseBody: unknown,
  responseHeaders: Record<string, string>,
  duration: number
): AssertionResult {
  let actual: string;
  const expected = assertion.expected;

  switch (assertion.type) {
    case 'status':
      actual = String(statusCode);
      break;
    case 'jsonpath': {
      const val = jsonPathGet(responseBody, assertion.path);
      if (assertion.operator === 'exists') {
        const passed = val !== undefined && val !== null;
        return {
          assertionId: assertion.id,
          passed,
          description: `${assertion.path} exists`,
          actual: val !== undefined ? JSON.stringify(val) : 'undefined',
          expected: 'not null/undefined',
        };
      }
      actual = val !== undefined && val !== null ? String(val) : 'undefined';
      break;
    }
    case 'header':
      actual = String(responseHeaders[assertion.path.toLowerCase()] || '');
      break;
    case 'response_time':
      actual = String(duration);
      break;
    default:
      actual = '';
  }

  let passed = false;
  switch (assertion.operator) {
    case 'eq':   passed = actual === expected; break;
    case 'neq':  passed = actual !== expected; break;
    case 'gt':   passed = parseFloat(actual) > parseFloat(expected); break;
    case 'lt':   passed = parseFloat(actual) < parseFloat(expected); break;
    case 'contains': passed = actual.includes(expected); break;
    case 'exists': passed = actual !== 'undefined'; break;
  }

  return {
    assertionId: assertion.id,
    passed,
    description: `${assertion.type} ${assertion.path || ''} ${assertion.operator} ${expected}`,
    actual,
    expected,
  };
}

/** 执行单条测试用例 */
export async function executeTestCase(tc: TestCase): Promise<TestRunResult> {
  const start = performance.now();

  try {
    const url = `http://localhost:3000${tc.path}`;
    const fetchOptions: RequestInit = {
      method: tc.method,
      headers: tc.headers,
    };

    if (tc.body && ['POST', 'PUT'].includes(tc.method)) {
      fetchOptions.body = tc.body;
    }

    const response = await fetch(url, fetchOptions);
    const statusCode = response.status;
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((v, k) => { responseHeaders[k] = v; });

    let responseBody: unknown;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('json')) {
      responseBody = await response.json();
    } else {
      responseBody = await response.text();
    }

    const duration = Math.round(performance.now() - start);

    const assertionResults = tc.assertions.map((a) =>
      evaluateAssertion(a, statusCode, responseBody, responseHeaders, duration)
    );

    const allPassed = assertionResults.every((r) => r.passed);

    return {
      caseId: tc.id,
      caseName: tc.name,
      passed: allPassed,
      duration,
      statusCode,
      responseBody: JSON.stringify(responseBody),
      responseHeaders,
      assertions: assertionResults,
    };
  } catch (e) {
    const duration = Math.round(performance.now() - start);
    return {
      caseId: tc.id,
      caseName: tc.name,
      passed: false,
      duration,
      statusCode: 0,
      responseBody: '',
      responseHeaders: {},
      assertions: [],
      error: e instanceof Error ? e.message : '请求失败',
    };
  }
}
