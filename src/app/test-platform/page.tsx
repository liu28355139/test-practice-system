'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { TestCase, Assertion, TestRunResult, BatchRunResult } from '@/types/test-case';

/* ========== 帮助函数 ========== */
function genAssertionId(): string {
  return Math.random().toString(36).slice(2, 10);
}

const emptyAssertion = (): Assertion => ({
  id: genAssertionId(),
  type: 'status',
  path: '',
  operator: 'eq',
  expected: '200',
});

const emptyCase = (): Partial<TestCase> => ({
  name: '',
  description: '',
  method: 'GET' as const,
  path: '/api/',
  headers: { 'Content-Type': 'application/json' },
  body: '',
  assertions: [emptyAssertion()],
  enabled: true,
});

/* ========== 主页面 ========== */
export default function TestPlatformPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading, router]);

  if (isLoading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">加载中...</div>;
  if (!user) return null;

  return (
    <div className="h-screen flex flex-col bg-zinc-50">
      <Header user={user} />
      <PlatformBody />
    </div>
  );
}

function Header({ user }: { user: { username: string; role: string } }) {
  const router = useRouter();
  const { logout } = useAuth();
  return (
    <header className="bg-white border-b px-6 py-2.5 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-4">
        <button onClick={() => router.push('/')} className="text-sm text-muted-foreground hover:text-foreground">&larr; 返回系统</button>
        <h1 className="font-semibold">测试平台</h1>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">{user.username}</span>
        <Button variant="outline" size="sm" onClick={logout}>退出</Button>
      </div>
    </header>
  );
}

/* ========== 平台主体 ========== */
function PlatformBody() {
  const [cases, setCases] = useState<TestCase[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<TestCase> | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<BatchRunResult | null>(null);
  const [running, setRunning] = useState(false);

  const fetchCases = useCallback(async () => {
    const res = await fetch('/api/test-cases');
    const data = await res.json();
    if (data.success) setCases(data.data);
  }, []);

  useEffect(() => { fetchCases(); }, [fetchCases]);

  const selected = cases.find((c) => c.id === selectedId) || null;

  const handleSelect = (id: string) => {
    setSelectedId(id);
    const c = cases.find((x) => x.id === id);
    if (c) setEditing({ ...c, assertions: c.assertions.map((a) => ({ ...a })) });
  };

  const handleNew = () => {
    setSelectedId(null);
    setEditing(emptyCase());
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/test-cases/${id}`, { method: 'DELETE' });
    if (selectedId === id) { setSelectedId(null); setEditing(null); }
    setCheckedIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
    fetchCases();
  };

  const runSelected = async () => {
    setRunning(true);
    setResults(null);
    const ids = checkedIds.size > 0 ? Array.from(checkedIds) : cases.filter((c) => c.enabled).map((c) => c.id);
    const res = await fetch('/api/test-cases/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caseIds: ids }),
    });
    const data = await res.json();
    if (data.success) setResults(data.data);
    setRunning(false);
  };

  const runAll = async () => {
    setCheckedIds(new Set());
    setRunning(true);
    setResults(null);
    const res = await fetch('/api/test-cases/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caseIds: [] }),
    });
    const data = await res.json();
    if (data.success) setResults(data.data);
    setRunning(false);
  };

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const handleExport = async () => {
    const ids = checkedIds.size > 0 ? Array.from(checkedIds) : [];
    const res = await fetch('/api/test-cases/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caseIds: ids }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `test_exported_${Date.now()}.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* ---- 左侧：用例列表 ---- */}
      <aside className="w-72 bg-white border-r flex flex-col shrink-0">
        <div className="p-3 border-b flex gap-1">
          <Button size="sm" className="flex-1" onClick={handleNew}>+ 新增</Button>
          <Button size="sm" variant="outline" onClick={runSelected} disabled={running}>
            {running ? '执行中...' : '▶ 选中'}
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {cases.map((c) => (
            <div
              key={c.id}
              className={`px-3 py-2.5 border-b border-zinc-100 cursor-pointer hover:bg-zinc-50 flex items-start gap-2 ${
                selectedId === c.id ? 'bg-blue-50 border-l-2 border-l-blue-500' : ''
              }`}
              onClick={() => handleSelect(c.id)}
            >
              <input
                type="checkbox"
                checked={checkedIds.has(c.id)}
                onChange={(e) => { e.stopPropagation(); toggleCheck(c.id); }}
                className="mt-0.5 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">{c.name}</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <MethodBadge method={c.method} />
                  <span className="text-xs text-muted-foreground truncate">{c.path}</span>
                </div>
              </div>
            </div>
          ))}
          {cases.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">暂无用例，点击"新增"创建</p>
          )}
        </div>
        <div className="p-3 border-t space-y-2">
          <Button size="sm" variant="secondary" className="w-full" onClick={runAll} disabled={running}>
            {running ? '⏳ 执行中...' : '▶ 执行全部'}
          </Button>
          <Button size="sm" variant="outline" className="w-full" onClick={handleExport}>
            ⬇ 导出为 pytest 脚本
          </Button>
        </div>
      </aside>

      {/* ---- 右侧：编辑器 + 结果面板 ---- */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* 结果面板 */}
        {results && <ResultPanel results={results} onClose={() => setResults(null)} />}

        {/* 编辑器 */}
        <div className="flex-1 overflow-y-auto p-6">
          {editing ? (
            <CaseEditor
              tc={editing}
              onChange={setEditing}
              onSave={async () => {
                if (!editing.name || !editing.path) return;
                const payload = { ...editing };
                const method = selectedId
                  ? await fetch(`/api/test-cases/${selectedId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
                  : await fetch('/api/test-cases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                const d = await method.json();
                if (d.success) {
                  fetchCases();
                  if (!selectedId) setSelectedId(d.data.id);
                }
              }}
              onRun={async () => {
                if (!editing.name || !editing.path) return;
                // 先保存
                const payload = { ...editing };
                const saveMethod = selectedId
                  ? await fetch(`/api/test-cases/${selectedId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
                  : await fetch('/api/test-cases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                const saveData = await saveMethod.json();
                const caseId = saveData.data?.id || selectedId;
                if (!caseId) return;
                if (!selectedId) { setSelectedId(caseId); fetchCases(); }

                // 执行单条
                setRunning(true);
                setResults(null);
                const res = await fetch(`/api/test-cases/${caseId}/run`, { method: 'POST' });
                const data = await res.json();
                if (data.success) {
                  setResults({
                    total: 1,
                    passed: data.data.passed ? 1 : 0,
                    failed: data.data.passed ? 0 : 1,
                    duration: data.data.duration,
                    results: [data.data],
                  });
                }
                setRunning(false);
              }}
              onDelete={selectedId ? () => handleDelete(selectedId) : undefined}
              isNew={!selectedId}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-muted-foreground">
              <p>选择一个用例或点击"新增"开始</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/* ========== HTTP 方法徽章 ========== */
const METHOD_COLOR: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  GET: 'default',
  POST: 'secondary',
  PUT: 'outline',
  DELETE: 'destructive',
};

function MethodBadge({ method }: { method: string }) {
  const variant = METHOD_COLOR[method] || 'secondary';
  return <Badge variant={variant} className="text-[10px] px-1 py-0 leading-normal">{method}</Badge>;
}

/* ========== 用例编辑器 ========== */
function CaseEditor({
  tc,
  onChange,
  onSave,
  onRun,
  onDelete,
  isNew,
}: {
  tc: Partial<TestCase>;
  onChange: (t: Partial<TestCase>) => void;
  onSave: () => void;
  onRun: () => void;
  onDelete?: () => void;
  isNew: boolean;
}) {
  const [running, setRunning] = useState(false);
  const set = (k: string, v: unknown) => onChange({ ...tc, [k]: v });

  const handleRun = async () => { setRunning(true); await onRun(); setRunning(false); };

  return (
    <Card className="max-w-2xl mx-auto">
      <CardContent className="space-y-5 pt-6">
        {/* 名称 */}
        <div className="space-y-1.5">
          <Label>用例名称 *</Label>
          <Input value={tc.name || ''} onChange={(e) => set('name', e.target.value)} placeholder="例：登录-管理员登录成功" />
        </div>

        {/* 描述 */}
        <div className="space-y-1.5">
          <Label>描述</Label>
          <Input value={tc.description || ''} onChange={(e) => set('description', e.target.value)} placeholder="这个用例验证什么？" />
        </div>

        {/* 请求方法 + 路径 */}
        <div className="grid grid-cols-[140px_1fr] gap-3">
          <div className="space-y-1.5">
            <Label>请求方法</Label>
            <Select value={tc.method || 'GET'} onValueChange={(v) => set('method', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="GET">GET</SelectItem>
                <SelectItem value="POST">POST</SelectItem>
                <SelectItem value="PUT">PUT</SelectItem>
                <SelectItem value="DELETE">DELETE</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>请求路径 *</Label>
            <Input value={tc.path || ''} onChange={(e) => set('path', e.target.value)} placeholder="/api/products" />
          </div>
        </div>

        {/* 请求体 */}
        {tc.method && ['POST', 'PUT'].includes(tc.method) && (
          <div className="space-y-1.5">
            <Label>请求体 (JSON)</Label>
            <textarea
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm font-mono shadow-sm min-h-[100px]"
              value={tc.body || ''}
              onChange={(e) => set('body', e.target.value)}
              placeholder='{"key": "value"}'
            />
          </div>
        )}

        {/* 断言 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>断言</Label>
            <Button
              size="sm"
              variant="outline"
              onClick={() => set('assertions', [...(tc.assertions || []), emptyAssertion()])}
            >
              + 添加断言
            </Button>
          </div>
          {(tc.assertions || []).map((a, i) => (
            <AssertionRow
              key={a.id}
              assertion={a}
              onChange={(updated) => {
                const copy = [...(tc.assertions || [])];
                copy[i] = updated;
                set('assertions', copy);
              }}
              onRemove={() => {
                const copy = [...(tc.assertions || [])];
                copy.splice(i, 1);
                set('assertions', copy);
              }}
            />
          ))}
          {(tc.assertions || []).length === 0 && (
            <p className="text-xs text-muted-foreground">暂无断言，默认只检查 HTTP 状态码。</p>
          )}
        </div>

        {/* 操作按钮 */}
        <div className="flex gap-2 pt-2 border-t">
          <Button onClick={onSave} disabled={!tc.name || !tc.path}>保存</Button>
          <Button variant="secondary" onClick={handleRun} disabled={!tc.name || !tc.path || running}>
            {running ? '执行中...' : '▶ 保存并运行'}
          </Button>
          <div className="flex-1" />
          {!isNew && onDelete && (
            <Button variant="destructive" onClick={onDelete}>删除</Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* ========== 断言行 ========== */
function AssertionRow({
  assertion,
  onChange,
  onRemove,
}: {
  assertion: Assertion;
  onChange: (a: Assertion) => void;
  onRemove: () => void;
}) {
  const set = (k: string, v: string) => onChange({ ...assertion, [k]: v });
  const needsPath = assertion.type === 'jsonpath' || assertion.type === 'header';
  const needsExpected = assertion.operator !== 'exists';

  return (
    <div className="flex items-center gap-1.5 flex-wrap p-2 border rounded-md bg-zinc-50 text-sm">
      <Select value={assertion.type} onValueChange={(v) => set('type', v)}>
        <SelectTrigger className="h-7 w-[100px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="status">状态码</SelectItem>
          <SelectItem value="jsonpath">JSONPath</SelectItem>
          <SelectItem value="header">响应头</SelectItem>
          <SelectItem value="response_time">响应时间</SelectItem>
        </SelectContent>
      </Select>

      {needsPath && (
        <Input
          className="h-7 w-[140px] text-xs font-mono"
          placeholder="$.success"
          value={assertion.path}
          onChange={(e) => set('path', e.target.value)}
        />
      )}

      <Select value={assertion.operator} onValueChange={(v) => set('operator', v)}>
        <SelectTrigger className="h-7 w-[80px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="eq">等于</SelectItem>
          <SelectItem value="neq">不等于</SelectItem>
          <SelectItem value="gt">大于</SelectItem>
          <SelectItem value="lt">小于</SelectItem>
          <SelectItem value="contains">包含</SelectItem>
          <SelectItem value="exists">存在</SelectItem>
        </SelectContent>
      </Select>

      {needsExpected && (
        <Input
          className="h-7 w-[120px] text-xs"
          placeholder="期望值"
          value={assertion.expected}
          onChange={(e) => set('expected', e.target.value)}
        />
      )}

      <button onClick={onRemove} className="text-red-400 hover:text-red-600 ml-1 text-lg leading-none">&times;</button>
    </div>
  );
}

/* ========== 执行结果面板 ========== */
function ResultPanel({ results, onClose }: { results: BatchRunResult; onClose: () => void }) {
  return (
    <div className="bg-white border-b px-6 py-3 shrink-0">
      <div className="flex items-center justify-between max-w-2xl mx-auto">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-sm">
            执行结果：{results.total} 条
          </span>
          <span className="text-sm text-green-600">{results.passed} 通过</span>
          {results.failed > 0 && <span className="text-sm text-red-500">{results.failed} 失败</span>}
          <span className="text-xs text-muted-foreground">耗时 {results.duration}ms</span>
        </div>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-lg leading-none">&times;</button>
      </div>
      <div className="max-w-2xl mx-auto mt-2 max-h-[200px] overflow-y-auto space-y-1">
        {results.results.map((r) => (
          <ResultRow key={r.caseId} result={r} />
        ))}
      </div>
    </div>
  );
}

function ResultRow({ result }: { result: TestRunResult }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={`border rounded-md p-2 text-sm ${result.passed ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
      <div className="flex items-center gap-2 cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <span>{result.passed ? '✅' : '❌'}</span>
        <span className="flex-1 truncate">{result.caseName}</span>
        <span className="text-xs text-muted-foreground">{result.duration}ms</span>
        <span className="text-xs text-muted-foreground">状态码: {result.statusCode || 'N/A'}</span>
        <span className="text-xs text-muted-foreground">{expanded ? '收起' : '详情'}</span>
      </div>
      {expanded && (
        <div className="mt-2 pl-6 space-y-1 text-xs">
          {result.error && <p className="text-red-500">错误: {result.error}</p>}
          {result.assertions.map((a) => (
            <div key={a.assertionId} className="flex items-center gap-2">
              <span>{a.passed ? '✅' : '❌'}</span>
              <span className="text-muted-foreground">{a.description}</span>
              {!a.passed && (
                <>
                  <span className="text-red-500">期望: {a.expected}</span>
                  <span className="text-red-500">实际: {a.actual}</span>
                </>
              )}
            </div>
          ))}
          <details className="mt-1">
            <summary className="cursor-pointer text-muted-foreground">响应体</summary>
            <pre className="mt-1 bg-zinc-100 p-2 rounded text-xs overflow-x-auto max-h-[120px]">
              {tryFormatJson(result.responseBody)}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}

function tryFormatJson(s: string): string {
  try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; }
}
