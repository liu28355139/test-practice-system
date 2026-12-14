/** 断言类型 */
export interface Assertion {
  id: string;
  type: 'status' | 'jsonpath' | 'header' | 'response_time';
  /** JSONPath 表达式，如 $.success、$.data.items[0].name */
  path: string;
  /** 比较运算符 */
  operator: 'eq' | 'neq' | 'gt' | 'lt' | 'contains' | 'exists';
  /** 期望值（exists 不需要） */
  expected: string;
}

/** 测试用例 */
export interface TestCase {
  id: string;
  name: string;
  description: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  /** 请求头 */
  headers: Record<string, string>;
  /** 请求体（JSON 字符串） */
  body: string;
  assertions: Assertion[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

/** 单条断言执行结果 */
export interface AssertionResult {
  assertionId: string;
  passed: boolean;
  description: string;
  actual: string;
  expected: string;
}

/** 用例执行结果 */
export interface TestRunResult {
  caseId: string;
  caseName: string;
  passed: boolean;
  duration: number;
  statusCode: number;
  responseBody: string;
  responseHeaders: Record<string, string>;
  assertions: AssertionResult[];
  error?: string;
}

/** 批量执行结果 */
export interface BatchRunResult {
  total: number;
  passed: number;
  failed: number;
  duration: number;
  results: TestRunResult[];
}
