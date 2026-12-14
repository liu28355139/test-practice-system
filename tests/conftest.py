"""共享 fixtures——登录会话、测试数据、API 客户端"""

import pytest
import requests
from config import BASE_URL, API_PREFIX, TEST_USERS


class APIClient:
    """封装 requests，自动拼接 BASE_URL 和通用 headers"""

    def __init__(self, base_url: str = BASE_URL):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})

    def _url(self, path: str) -> str:
        return f"{self.base_url}{path}"

    def get(self, path: str, **kwargs):
        return self.session.get(self._url(path), **kwargs)

    def post(self, path: str, **kwargs):
        return self.session.post(self._url(path), **kwargs)

    def put(self, path: str, **kwargs):
        return self.session.put(self._url(path), **kwargs)

    def delete(self, path: str, **kwargs):
        return self.session.delete(self._url(path), **kwargs)

    def login(self, username: str, password: str):
        """登录并返回响应"""
        return self.post("/api/auth/login", json={"username": username, "password": password})


@pytest.fixture(scope="session")
def client():
    """未登录的 API 客户端（session 级别复用）"""
    return APIClient()


@pytest.fixture(scope="session")
def admin_client():
    """已登录的管理员客户端"""
    c = APIClient()
    c.login("admin", "admin123")
    return c


@pytest.fixture(scope="session")
def user_client():
    """已登录的普通用户客户端"""
    c = APIClient()
    c.login("user", "user123")
    return c


@pytest.fixture
def sample_product(admin_client):
    """创建一个测试商品，测试结束删除"""
    resp = admin_client.post("/api/products", json={
        "name": "pytest测试商品",
        "description": "自动化测试创建",
        "price": 99.9,
        "stock": 50,
        "category": "测试分类",
        "status": "active",
    })
    data = resp.json()
    product = data["data"]
    yield product
    # teardown: 删除测试商品
    admin_client.delete(f"/api/products/{product['id']}")


@pytest.fixture
def sample_order(user_client):
    """创建一个测试订单，测试结束删除"""
    resp = user_client.post("/api/orders", json={
        "userId": "2",
        "products": [{"productId": "1", "quantity": 1}],
        "shippingAddress": "pytest测试地址",
    })
    data = resp.json()
    order = data["data"]
    yield order
    # teardown: 删除测试订单
    user_client.delete(f"/api/orders/{order['id']}")
