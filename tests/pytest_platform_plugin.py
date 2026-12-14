"""
pytest 插件——直接加载测试平台的用例数据，在 pytest 中执行。

用法 1（从运行中的平台 API 拉取）：
    pytest tests/test_platform_bridge.py -v

用法 2（从 JSON 文件加载）：
    pytest tests/test_platform_bridge.py -v --platform-cases=cases.json

两种模式自动适配：
  - 平台运行时 → 调用 API 拉取数据
  - 平台未启动 → 从本地 JSON 文件加载
"""
import json
import os
import time
from pathlib import Path

import pytest
import requests


def fetch_from_api(base_url: str = "http://localhost:3000"):
    """从测试平台 API 拉取启用的用例"""
    try:
        resp = requests.get(f"{base_url}/api/test-cases", timeout=5)
        data = resp.json()
        if data.get("success"):
            return [c for c in data["data"] if c.get("enabled", True)]
    except Exception:
        pass
    return []


def load_from_json(filepath: str):
    """从 JSON 文件加载用例"""
    with open(filepath, "r", encoding="utf-8") as f:
        cases = json.load(f)
    return cases


def evaluate_jsonpath(obj, expr):
    """简单的 JSONPath 求值——支持 $.success、$.data.items[0].name"""
    if not expr.startswith("$."):
        return None
    parts = expr[2:].split(".")
    current = obj
    for part in parts:
        if current is None:
            return None
        bracket = __import__("re").match(r"^(.+?)\[(\d+)\]$", part)
        if bracket:
            current = current.get(bracket.group(1))
            if isinstance(current, list):
                current = current[int(bracket.group(2))]
        else:
            if isinstance(current, dict):
                current = current.get(part)
            else:
                return None
    return current


def execute_case(tc: dict):
    """执行单条平台用例，返回 (passed, detail)"""
    method = tc["method"]
    url = f'http://localhost:3000{tc["path"]}'
    headers = tc.get("headers", {})

    start = time.time()
    try:
        if method in ("POST", "PUT") and tc.get("body"):
            resp = requests.request(method, url, headers=headers, json=json.loads(tc["body"]), timeout=30)
        else:
            resp = requests.request(method, url, headers=headers, timeout=30)
        status_code = resp.status_code
        try:
            body = resp.json()
        except Exception:
            body = resp.text
    except Exception as e:
        duration = int((time.time() - start) * 1000)
        return (
            False,
            {
                "caseId": tc["id"],
                "caseName": tc["name"],
                "passed": False,
                "duration": duration,
                "statusCode": 0,
                "responseBody": str(e),
                "error": str(e),
                "assertions": [],
            },
        )

    duration = int((time.time() - start) * 1000)
    assertion_results = []

    for a in tc.get("assertions", []):
        if a["type"] == "status":
            actual = str(status_code)
            passed = _compare(actual, a["operator"], a["expected"])
            assertion_results.append({
                "assertionId": a["id"],
                "passed": passed,
                "description": f'status {a["operator"]} {a["expected"]}',
                "actual": actual,
                "expected": a["expected"],
            })

        elif a["type"] == "jsonpath":
            val = evaluate_jsonpath(body, a["path"])
            if a["operator"] == "exists":
                passed = val is not None
                actual_str = "exists" if val is not None else "null"
            else:
                if isinstance(val, bool):
                    actual_str = "true" if val else "false"
                else:
                    actual_str = str(val) if val is not None else "None"
                passed = _compare(actual_str, a["operator"], a["expected"])
            assertion_results.append({
                "assertionId": a["id"],
                "passed": passed,
                "description": f'{a["path"]} {a["operator"]} {a["expected"]}',
                "actual": actual_str,
                "expected": a["expected"],
            })

        elif a["type"] == "header":
            actual = resp.headers.get(a["path"], "")
            passed = _compare(actual, a["operator"], a["expected"])
            assertion_results.append({
                "assertionId": a["id"],
                "passed": passed,
                "description": f'header {a["path"]} {a["operator"]} {a["expected"]}',
                "actual": actual,
                "expected": a["expected"],
            })

        elif a["type"] == "response_time":
            actual = str(duration)
            passed = _compare(actual, a["operator"], a["expected"])
            assertion_results.append({
                "assertionId": a["id"],
                "passed": passed,
                "description": f'response_time {a["operator"]} {a["expected"]}ms',
                "actual": actual,
                "expected": a["expected"],
            })

        else:
            assertion_results.append({
                "assertionId": a["id"],
                "passed": True,
                "description": "unknown type",
                "actual": "",
                "expected": "",
            })

    all_passed = all(r["passed"] for r in assertion_results)
    return (
        all_passed,
        {
            "caseId": tc["id"],
            "caseName": tc["name"],
            "passed": all_passed,
            "duration": duration,
            "statusCode": status_code,
            "responseBody": json.dumps(body, ensure_ascii=False) if isinstance(body, (dict, list)) else str(body),
            "assertions": assertion_results,
        },
    )


def _compare(actual: str, operator: str, expected: str) -> bool:
    if operator == "eq":
        return actual == expected
    if operator == "neq":
        return actual != expected
    if operator == "contains":
        return expected in actual
    if operator == "gt":
        try:
            return float(actual) > float(expected)
        except Exception:
            return False
    if operator == "lt":
        try:
            return float(actual) < float(expected)
        except Exception:
            return False
    if operator == "exists":
        return actual not in ("None", "null", "undefined", "")
    return False


# ---- pytest 集成 ----

def _load_cases(request):
    """加载用例数据——优先从 API，回退到本地文件"""
    # 检查是否指定了本地文件
    filepath = request.config.getoption("--platform-cases", default=None)
    if filepath:
        return load_from_json(filepath)

    # 尝试从 API 拉取
    base_url = request.config.getoption("--platform-api", default="http://localhost:3000")
    cases = fetch_from_api(base_url)
    if cases:
        return cases

    # 回退到 JSON 文件
    json_path = Path(__file__).parent / "platform_cases_snapshot.json"
    if json_path.exists():
        return load_from_json(str(json_path))

    pytest.skip("无法加载平台用例：平台未启动且无本地 JSON 快照")


def pytest_addoption(parser):
    parser.addoption("--platform-cases", default=None, help="从 JSON 文件加载平台用例")
    parser.addoption("--platform-api", default="http://localhost:3000", help="测试平台 API 地址")


def pytest_generate_tests(metafunc):
    """动态生成用例参数"""
    if "platform_case" in metafunc.fixturenames:
        cases = _load_cases(metafunc)
        metafunc.parametrize(
            "platform_case",
            cases,
            ids=[f"{c['method']} {c['path']} — {c['name']}" for c in cases],
        )
