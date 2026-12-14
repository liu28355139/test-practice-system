"""
测试平台桥接——让 pytest 直接跑平台用例。

使用方式：
  # 从运行中的平台拉取用例并执行
  pytest tests/test_platform_bridge.py -v

  # 从 JSON 快照文件加载
  pytest tests/test_platform_bridge.py -v --platform-cases=tests/platform_cases_snapshot.json

  #  指定平台地址
  pytest tests/test_platform_bridge.py -v --platform-api=http://localhost:3000
"""

import pytest

pytest_plugins = ["pytest_platform_plugin"]


def test_platform_case(platform_case):
    """
    动态测试——每条平台用例都会生成一个独立的 pytest 测试项。

    platform_case 由 pytest_generate_tests 在插件中注入，
    包含: id, name, method, path, headers, body, assertions
    """
    from pytest_platform_plugin import execute_case

    passed, detail = execute_case(platform_case)

    if not passed:
        # 构造清晰的失败信息
        failures = [a for a in detail["assertions"] if not a["passed"]]
        fail_lines = ["", f"用例: {detail['caseName']}", f"状态码: {detail['statusCode']}"]
        for f in failures:
            fail_lines.append(
                f"  ✗ {f['description']} → 期望: {f['expected']}, 实际: {f['actual']}"
            )
        if detail.get("error"):
            fail_lines.append(f"  错误: {detail['error']}")
        fail_lines.append(f"  响应体: {detail['responseBody'][:500]}")
        pytest.fail("\n".join(fail_lines))

    # 成功时也输出摘要
    duration = detail["duration"]
    assertion_count = len(detail["assertions"])
    print(f"  ✓ {assertion_count} 个断言通过, 耗时 {duration}ms")
