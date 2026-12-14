"""
从测试平台导出的 pytest 用例
导出时间: 2026-05-22T15:56:58.741Z
用例数量: 8
"""

import requests
import json

BASE_URL = "http://localhost:3000"


def test_登录_管理员登录成功():
    """验证管理员账号正常登录"""
    import time
    start = time.time()

    _body = '''{"username":"admin","password":"admin123"}'''
    resp = requests.post(f"{BASE_URL}/api/auth/login",
        headers={
            "Content-Type": "application/json",
        },
        json=json.loads(_body)
    )

    duration = (time.time() - start) * 1000

    body = resp.json()

    assert resp.status_code == 200, f"状态码期望 200 实际 {resp.status_code}"
    assert body["success"] == True, f"$.success 期望 eq true 实际 {body["success"]}"
    assert body["data"]["role"] == "admin", f"$.data.role 期望 eq admin 实际 {body["data"]["role"]}"

def test_登录_密码错误应返回401():
    """验证错误密码被拦截"""
    import time
    start = time.time()

    _body = '''{"username":"admin","password":"wrongpass"}'''
    resp = requests.post(f"{BASE_URL}/api/auth/login",
        headers={
            "Content-Type": "application/json",
        },
        json=json.loads(_body)
    )

    duration = (time.time() - start) * 1000

    body = resp.json()

    assert resp.status_code == 401, f"状态码期望 401 实际 {resp.status_code}"
    assert body["success"] == False, f"$.success 期望 eq false 实际 {body["success"]}"
    assert "密码" in str(body["error"]), f"$.error 期望包含 密码 实际 {str(body["error"])}"

def test_商品_获取商品列表():
    """验证分页查询商品列表"""
    import time
    start = time.time()

    resp = requests.get(f"{BASE_URL}/api/products"
    )

    duration = (time.time() - start) * 1000

    body = resp.json()

    assert resp.status_code == 200, f"状态码期望 200 实际 {resp.status_code}"
    assert body["success"] == True, f"$.success 期望 eq true 实际 {body["success"]}"
    assert body["data"]["total"] > 0, f"$.data.total 期望 gt 0 实际 {body["data"]["total"]}"

def test_商品_获取不存在的商品返回404():
    """验证 404 处理"""
    import time
    start = time.time()

    resp = requests.get(f"{BASE_URL}/api/products/99999"
    )

    duration = (time.time() - start) * 1000

    body = resp.json()

    assert resp.status_code == 404, f"状态码期望 404 实际 {resp.status_code}"
    assert body["success"] == False, f"$.success 期望 eq false 实际 {body["success"]}"

def test_商品_创建商品参数校验():
    """名称为空应返回400"""
    import time
    start = time.time()

    _body = '''{"name":"","description":"d","price":10,"stock":10,"category":"c","status":"active"}'''
    resp = requests.post(f"{BASE_URL}/api/products",
        headers={
            "Content-Type": "application/json",
        },
        json=json.loads(_body)
    )

    duration = (time.time() - start) * 1000

    body = resp.json()

    assert resp.status_code == 400, f"状态码期望 400 实际 {resp.status_code}"
    assert "必填" in str(body["error"]), f"$.error 期望包含 必填 实际 {str(body["error"])}"

def test_订单_获取订单列表():
    """验证订单列表查询"""
    import time
    start = time.time()

    resp = requests.get(f"{BASE_URL}/api/orders"
    )

    duration = (time.time() - start) * 1000

    body = resp.json()

    assert resp.status_code == 200, f"状态码期望 200 实际 {resp.status_code}"
    assert body["data"]["total"] > 0, f"$.data.total 期望 gt 0 实际 {body["data"]["total"]}"

def test_订单_无商品创建订单应失败():
    """products 为空数组应返回400"""
    import time
    start = time.time()

    _body = '''{"userId":"2","products":[],"shippingAddress":"test"}'''
    resp = requests.post(f"{BASE_URL}/api/orders",
        headers={
            "Content-Type": "application/json",
        },
        json=json.loads(_body)
    )

    duration = (time.time() - start) * 1000

    assert resp.status_code == 400, f"状态码期望 400 实际 {resp.status_code}"

def test_订单_响应时间应小于500ms():
    """性能基准"""
    import time
    start = time.time()

    resp = requests.get(f"{BASE_URL}/api/orders?page=1&pageSize=10"
    )

    duration = (time.time() - start) * 1000

    assert duration < 500, f"响应时间期望 lt 500ms 实际 {duration}ms"
