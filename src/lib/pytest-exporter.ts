import type { TestCase, Assertion } from '@/types/test-case';

/** 把一个 JSONPath 表达式转换为 Python 取值表达式 */
/** 将期望值转换为 Python 字面量（处理 bool/number/string） */
function toPythonLiteral(v: string): string {
  if (v === 'true') return 'True';
  if (v === 'false') return 'False';
  if (v === 'null' || v === 'None') return 'None';
  if (!isNaN(Number(v)) && v.trim() !== '') return v;
  return `"${v}"`;
}

function jsonPathToPython(expr: string): string {
  if (!expr.startsWith('$.')) return 'None';
  const parts = expr.slice(2).split('.');
  let py = 'body';
  for (const part of parts) {
    const bracketMatch = part.match(/^(.+?)\[(\d+)\]$/);
    if (bracketMatch) {
      py += `["${bracketMatch[1]}"][${bracketMatch[2]}]`;
    } else {
      py += `["${part}"]`;
    }
  }
  return py;
}

/** 将一条断言翻译为 Python assert + 错误消息 */
function assertionToPython(a: Assertion): string {
  const opMap: Record<string, string> = {
    eq: '==',
    neq: '!=',
    gt: '>',
    lt: '<',
  };

  switch (a.type) {
    case 'status':
      if (a.operator === 'contains') {
        return `    assert str(resp.status_code) in "${a.expected}", f"状态码期望包含 ${a.expected} 实际 {resp.status_code}"`;
      }
      if (a.operator === 'exists') {
        return `    assert resp.status_code, "状态码不存在"`;
      }
      return `    assert resp.status_code ${opMap[a.operator] || '=='} ${a.expected}, f"状态码期望 ${a.expected} 实际 {resp.status_code}"`;

    case 'jsonpath': {
      const pyPath = jsonPathToPython(a.path);
      const pyExpected = toPythonLiteral(a.expected);
      if (a.operator === 'exists') {
        return `    assert ${pyPath} is not None, f"${a.path} 不存在"`;
      }
      if (a.operator === 'contains') {
        return `    assert "${a.expected}" in str(${pyPath}), f"${a.path} 期望包含 ${a.expected} 实际 {str(${pyPath})}"`;
      }
      if (a.operator in opMap) {
        return `    assert ${pyPath} ${opMap[a.operator]} ${pyExpected}, f"${a.path} 期望 ${a.operator} ${a.expected} 实际 {${pyPath}}"`;
      }
      return `    assert str(${pyPath}) == "${a.expected}", f"${a.path} 期望 ${a.expected} 实际 {${pyPath}}"`;
    }

    case 'header':
      if (a.operator === 'exists') {
        return `    assert resp.headers.get("${a.path}") is not None, f"响应头 ${a.path} 不存在"`;
      }
      if (a.operator === 'contains') {
        return `    assert "${a.expected}" in resp.headers.get("${a.path}", ""), f"响应头 ${a.path} 期望包含 ${a.expected}"`;
      }
      if (a.operator in opMap) {
        return `    assert resp.headers.get("${a.path}", "") ${opMap[a.operator]} "${a.expected}", f"响应头 ${a.path} 期望 ${a.operator} ${a.expected} 实际 {resp.headers.get('${a.path}', '')}"`;
      }
      return `    assert resp.headers.get("${a.path}", "") == "${a.expected}", f"响应头 ${a.path} 验证失败"`;

    case 'response_time':
      return `    assert duration ${opMap[a.operator] || '<'} ${a.expected}, f"响应时间期望 ${a.operator} ${a.expected}ms 实际 {duration}ms"`;

    default:
      return '    assert True';
  }
}

/** 生成单条测试用例的 Python 函数代码 */
function generateTestCaseFunction(tc: TestCase): string {
  const safeName = tc.name.replace(/[^a-zA-Z0-9_一-龥]/g, '_');
  const lines: string[] = [];

  lines.push('');
  lines.push(`def test_${safeName}():`);
  if (tc.description) {
    lines.push(`    """${tc.description}"""`);
  }

  // 构造请求
  lines.push('    import time');
  lines.push('    start = time.time()');
  lines.push('');

  const hasBody = ['POST', 'PUT'].includes(tc.method) && tc.body;
  const url = `{BASE_URL}${tc.path}`;
  if (hasBody) {
    // 用 json.loads + 三引号，安全处理所有特殊字符
    let bodyStr = tc.body;
    if (tc.body.includes("'''")) {
      // 包含三引号时退避到 repr 方式
      bodyStr = tc.body.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      lines.push(`    _body = '${bodyStr}'`);
    } else {
      lines.push(`    _body = '''${tc.body}'''`);
    }
    lines.push(`    resp = requests.${tc.method.toLowerCase()}(f"${url}",`);
    lines.push('        headers={');
    for (const [k, v] of Object.entries(tc.headers)) {
      lines.push(`            "${k}": "${v}",`);
    }
    lines.push('        },');
    lines.push('        json=json.loads(_body)');
    lines.push('    )');
  } else {
    lines.push(`    resp = requests.${tc.method.toLowerCase()}(f"${url}"`);
    if (Object.keys(tc.headers).length > 0) {
      lines.push('        , headers={');
      for (const [k, v] of Object.entries(tc.headers)) {
        lines.push(`            "${k}": "${v}",`);
      }
      lines.push('        }');
    }
    lines.push('    )');
  }

  lines.push('');
  lines.push('    duration = (time.time() - start) * 1000');
  lines.push('');

  // 解析 JSON
  const needsJson = tc.assertions.some((a) => a.type === 'jsonpath');
  if (needsJson) {
    lines.push('    body = resp.json()');
    lines.push('');
  }

  // 断言
  for (const a of tc.assertions) {
    lines.push(assertionToPython(a));
  }

  return lines.join('\n');
}

/** 将一组用例导出为完整的 Python 测试文件 */
export function exportToPytest(cases: TestCase[]): string {
  const lines: string[] = [
    '"""',
    '从测试平台导出的 pytest 用例',
    `导出时间: ${new Date().toISOString()}`,
    `用例数量: ${cases.length}`,
    '"""',
    '',
    'import requests',
    'import json',
  ];

  // 把请求路径用到 BASE_URL 的替换成变量
  lines.push('');
  lines.push('BASE_URL = "http://localhost:3000"');
  lines.push('');

  for (const tc of cases) {
    lines.push(generateTestCaseFunction(tc));
  }

  // 加一个占位函数，保证 pytest 能发现这个文件
  if (cases.length === 0) {
    lines.push('');
    lines.push('def test_empty_export():');
    lines.push('    assert True, "无用例被选中导出"');
  }

  return lines.join('\n') + '\n';
}
