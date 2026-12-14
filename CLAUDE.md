# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

一个**自引用测试教学系统**——既是 CRUD 管理应用，也是 API 测试平台。登录后可以管理商品/订单，也可以在 `/test-platform` 页创建测试用例对自身 API 做自动化测试并导出为 pytest 脚本。

## 常用命令

```bash
# 启动开发服务器（必须先启动才能跑测试）
npm run dev

# 安装 Python 测试依赖（仅首次）
pip install -r requirements-test.txt

# 运行全部 pytest 用例（需要 dev server 已启动在 3000 端口）
pytest
# 或指定测试文件
pytest tests/test_auth.py

# 运行单个测试方法
pytest tests/test_auth.py::TestLogin::test_login_success_admin

# 按用例名称关键词过滤
pytest -k "TestLogin"

# 按标记运行（smoke / regression）
pytest -m smoke

# 前端 lint
npm run lint
```

> **注意：** 所有 Python 测试通过 HTTP 请求 `http://localhost:3000` 驱动，必须先运行 `npm run dev`。

## 技术栈

| 层 | 技术 |
|---|------|
| 前端框架 | Next.js 16.2.6 (App Router, RSC), React 19 |
| UI 组件 | Shadcn UI（Radix Nova 风格）+ Tailwind CSS v4 + Lucide 图标 |
| 路径别名 | `@/*` → `./src/*` |
| 数据层 | 纯内存 `MockDatabase`（无持久化，重启即重置为种子数据） |
| Python 测试 | pytest + requests，`tests/conftest.py` 提供 `APIClient` 夹具 |

## 架构分层

### 1. SUT（被测系统）— `src/app/api/`

三个 API 域，所有数据操作通过 `src/lib/store.ts` 的 `MockDatabase` 单例（种子数据：admin/admin123、user/user123 + 3 个商品 + 2 个订单）：

- **`/api/auth/`** — `login/route.ts`、`register/route.ts`
- **`/api/products/`** — 列表/创建（`route.ts`），单个 CRUD（`[id]/route.ts`）
- **`/api/orders/`** — 列表/创建（`route.ts`），单个 CRUD（`[id]/route.ts`）

所有 API 返回统一格式 `{ success: boolean, data?: T, error?: string }`。

### 2. 测试平台 — `src/app/test-platform/page.tsx` + `src/lib/test-case-store.ts` + `src/lib/test-runner.ts`

纯前端运行。用户在页面编辑测试用例，运行器在**浏览器端**通过 `fetch()` 向 `localhost:3000` 发起请求、用 JSONPath 验证响应。支持 4 种断言类型：`status`、`jsonpath`、`header`、`response_time`。

### 3. 导出 — `src/lib/pytest-exporter.ts` + `/api/test-cases/export/`

将平台内的测试用例翻译为标准 Python pytest 代码，写入 `tests/test_exported_from_platform.py`。

### 4. 外部 pytest 套件 — `tests/`

```python
# conftest.py 提供的核心 fixtures：
client()        # 未登录的 APIClient（session 级别复用）
admin_client()  # 已用 admin/admin123 登录
user_client()   # 已用 user/user123 登录
sample_product(admin_client)   # 创建一个测试商品，teardown 时自动删除
sample_order(user_client)      # 创建一个测试订单，teardown 时自动删除
```

`tests/config.py` 存放 `BASE_URL` 和 `TEST_USERS` 常量。`tests/pytest_platform_plugin.py` 允许 pytest 从平台 API 或 JSON 快照中动态拉取用例执行。

## 关键约定

- **内存数据库**：每次重启 `npm run dev` 数据重置为种子数据，测试可利用这个特性（如注册测试每次都从干净状态开始）
- **测试依赖 dev server**：所有测试用例发起真实 HTTP 请求到 `localhost:3000`，跑之前确保服务已启动
- **`APIClient.login()`** 不维护 session 状态（仅做一次 POST），夹具 `admin_client`/`user_client` 才在构造时调用 login
- **前端认证**：`src/lib/auth-context.tsx` 的 `AuthProvider` 用 localStorage 存用户信息，不是 cookie/token 模式
- **Shadcn 组件**使用 `radix-nova` 风格变体，多数组件同时导出 `size` 和 `variant` props
