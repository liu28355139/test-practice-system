"""测试配置"""

BASE_URL = "http://localhost:3000"
API_PREFIX = "/api"

# 测试账号
TEST_USERS = {
    "admin": {"username": "admin", "password": "admin123", "role": "admin"},
    "user": {"username": "user", "password": "user123", "role": "user"},
}

# 订单有效状态流转
ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"]
