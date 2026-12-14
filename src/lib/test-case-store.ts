import type { TestCase, Assertion } from '@/types/test-case';

// 生成短 ID
function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// 预置的示例用例，测试订单管理系统自身
const seedCases: TestCase[] = [
  {
    id: genId(),
    name: '登录-管理员登录成功',
    description: '验证管理员账号正常登录',
    method: 'POST',
    path: '/api/auth/login',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    assertions: [
      { id: 'a1', type: 'status', path: '', operator: 'eq', expected: '200' },
      { id: 'a2', type: 'jsonpath', path: '$.success', operator: 'eq', expected: 'true' },
      { id: 'a3', type: 'jsonpath', path: '$.data.role', operator: 'eq', expected: 'admin' },
    ],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: genId(),
    name: '登录-密码错误应返回401',
    description: '验证错误密码被拦截',
    method: 'POST',
    path: '/api/auth/login',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'wrongpass' }),
    assertions: [
      { id: 'b1', type: 'status', path: '', operator: 'eq', expected: '401' },
      { id: 'b2', type: 'jsonpath', path: '$.success', operator: 'eq', expected: 'false' },
      { id: 'b3', type: 'jsonpath', path: '$.error', operator: 'contains', expected: '密码' },
    ],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: genId(),
    name: '商品-获取商品列表',
    description: '验证分页查询商品列表',
    method: 'GET',
    path: '/api/products',
    headers: {},
    body: '',
    assertions: [
      { id: 'c1', type: 'status', path: '', operator: 'eq', expected: '200' },
      { id: 'c2', type: 'jsonpath', path: '$.success', operator: 'eq', expected: 'true' },
      { id: 'c3', type: 'jsonpath', path: '$.data.total', operator: 'gt', expected: '0' },
    ],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: genId(),
    name: '商品-获取不存在的商品返回404',
    description: '验证 404 处理',
    method: 'GET',
    path: '/api/products/99999',
    headers: {},
    body: '',
    assertions: [
      { id: 'd1', type: 'status', path: '', operator: 'eq', expected: '404' },
      { id: 'd2', type: 'jsonpath', path: '$.success', operator: 'eq', expected: 'false' },
    ],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: genId(),
    name: '商品-创建商品参数校验',
    description: '名称为空应返回400',
    method: 'POST',
    path: '/api/products',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: '',
      description: 'd',
      price: 10,
      stock: 10,
      category: 'c',
      status: 'active',
    }),
    assertions: [
      { id: 'e1', type: 'status', path: '', operator: 'eq', expected: '400' },
      { id: 'e2', type: 'jsonpath', path: '$.error', operator: 'contains', expected: '必填' },
    ],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: genId(),
    name: '订单-获取订单列表',
    description: '验证订单列表查询',
    method: 'GET',
    path: '/api/orders',
    headers: {},
    body: '',
    assertions: [
      { id: 'f1', type: 'status', path: '', operator: 'eq', expected: '200' },
      { id: 'f2', type: 'jsonpath', path: '$.data.total', operator: 'gt', expected: '0' },
    ],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: genId(),
    name: '订单-无商品创建订单应失败',
    description: 'products 为空数组应返回400',
    method: 'POST',
    path: '/api/orders',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: '2',
      products: [],
      shippingAddress: 'test',
    }),
    assertions: [
      { id: 'g1', type: 'status', path: '', operator: 'eq', expected: '400' },
    ],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: genId(),
    name: '订单-响应时间应小于500ms',
    description: '性能基准',
    method: 'GET',
    path: '/api/orders?page=1&pageSize=10',
    headers: {},
    body: '',
    assertions: [
      { id: 'h1', type: 'response_time', path: '', operator: 'lt', expected: '500' },
    ],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

class TestCaseStore {
  private cases: TestCase[] = [...seedCases];

  getAll(): TestCase[] {
    return this.cases;
  }

  getById(id: string): TestCase | undefined {
    return this.cases.find((c) => c.id === id);
  }

  add(tc: TestCase): TestCase {
    this.cases.push(tc);
    return tc;
  }

  update(id: string, updates: Partial<TestCase>): TestCase | undefined {
    const idx = this.cases.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    this.cases[idx] = { ...this.cases[idx], ...updates, updatedAt: new Date().toISOString() };
    return this.cases[idx];
  }

  delete(id: string): boolean {
    const idx = this.cases.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    this.cases.splice(idx, 1);
    return true;
  }
}

export const testCaseStore = new TestCaseStore();
