"""认证模块测试 —— 登录 / 注册"""

import pytest
from config import TEST_USERS


class TestLogin:
    """登录接口测试"""

    def test_login_success_admin(self, client):
        """管理员登录成功"""
        resp = client.login("admin", "admin123")
        body = resp.json()
        assert resp.status_code == 200
        assert body["success"] is True
        assert body["data"]["username"] == "admin"
        assert body["data"]["role"] == "admin"

    def test_login_success_user(self, client):
        """普通用户登录成功"""
        resp = client.login("user", "user123")
        body = resp.json()
        assert resp.status_code == 200
        assert body["success"] is True
        assert body["data"]["username"] == "user"

    def test_login_wrong_password(self, client):
        """密码错误返回 401"""
        resp = client.login("admin", "wrongpass")
        body = resp.json()
        assert resp.status_code == 401
        assert body["success"] is False
        assert "密码" in body["error"]

    def test_login_user_not_exist(self, client):
        """用户不存在返回 401"""
        resp = client.login("nobody", "123456")
        body = resp.json()
        assert resp.status_code == 401
        assert body["success"] is False
        assert "不存在" in body["error"]

    @pytest.mark.parametrize("payload,expected_msg", [
        ({"username": "", "password": "123"}, "用户名和密码不能为空"),
        ({"username": "admin"}, "用户名和密码不能为空"),
        ({}, "用户名和密码不能为空"),
    ])
    def test_login_empty_fields(self, client, payload, expected_msg):
        """必填字段校验"""
        resp = client.post("/api/auth/login", json=payload)
        body = resp.json()
        assert resp.status_code == 400
        assert expected_msg in body["error"]

    def test_login_sql_injection(self, client):
        """SQL 注入攻击被安全拦截"""
        resp = client.login("admin' OR '1'='1", "anything")
        body = resp.json()
        assert resp.status_code == 401
        assert body["success"] is False


class TestRegister:
    """注册接口测试"""

    def test_register_success(self, client):
        """正常注册"""
        resp = client.post("/api/auth/register", json={
            "username": f"newuser_pytest",
            "email": f"newuser_pytest@test.com",
            "password": "123456",
            "confirmPassword": "123456",
        })
        body = resp.json()
        assert resp.status_code == 201
        assert body["success"] is True
        assert body["data"]["username"] == "newuser_pytest"

    def test_register_duplicate_username(self, client):
        """重复用户名"""
        resp = client.post("/api/auth/register", json={
            "username": "admin",
            "email": "other@test.com",
            "password": "123456",
            "confirmPassword": "123456",
        })
        body = resp.json()
        assert resp.status_code == 400
        assert "已存在" in body["error"]

    def test_register_duplicate_email(self, client):
        """重复邮箱"""
        resp = client.post("/api/auth/register", json={
            "username": "new_username",
            "email": "admin@test.com",
            "password": "123456",
            "confirmPassword": "123456",
        })
        body = resp.json()
        assert resp.status_code == 400
        assert "邮箱" in body["error"]

    def test_register_password_mismatch(self, client):
        """两次密码不一致"""
        resp = client.post("/api/auth/register", json={
            "username": "someone",
            "email": "someone@test.com",
            "password": "123456",
            "confirmPassword": "654321",
        })
        body = resp.json()
        assert resp.status_code == 400
        assert "不一致" in body["error"]

    @pytest.mark.parametrize("payload,expected_msg", [
        ({"username": "ab", "email": "a@b.com", "password": "123456", "confirmPassword": "123456"}, "用户名长度"),
        ({"username": "valid", "email": "invalid", "password": "123456", "confirmPassword": "123456"}, "邮箱格式"),
        ({"username": "valid", "email": "a@b.com", "password": "12", "confirmPassword": "12"}, "密码长度"),
    ])
    def test_register_validation(self, client, payload, expected_msg):
        """字段校验——用户名长度、邮箱格式、密码长度"""
        resp = client.post("/api/auth/register", json=payload)
        body = resp.json()
        assert resp.status_code == 400
        assert expected_msg in body["error"]
