"""订单管理测试 —— 创建、状态流转、删除"""

import pytest
from config import ORDER_STATUSES


class TestGetOrders:
    """查询订单"""

    def test_list_orders(self, client):
        """获取订单列表"""
        resp = client.get("/api/orders")
        body = resp.json()
        assert resp.status_code == 200
        assert body["success"] is True
        assert body["data"]["total"] >= 2

    def test_list_orders_by_user(self, client):
        """按用户筛选订单"""
        resp = client.get("/api/orders?userId=2")
        body = resp.json()
        assert all(o["userId"] == "2" for o in body["data"]["items"])

    def test_list_orders_by_status(self, client):
        """按状态筛选"""
        resp = client.get("/api/orders?status=pending")
        body = resp.json()
        assert all(o["status"] == "pending" for o in body["data"]["items"])

    def test_get_order_by_id(self, client):
        """订单详情"""
        resp = client.get("/api/orders/1")
        body = resp.json()
        assert resp.status_code == 200
        assert body["data"]["id"] == "1"

    def test_get_order_not_found(self, client):
        """订单不存在"""
        resp = client.get("/api/orders/99999")
        assert resp.status_code == 404


class TestCreateOrder:
    """创建订单"""

    def test_create_order_success(self, user_client):
        """正常创建订单 + 库存扣减"""
        # 先查库存
        before = user_client.get("/api/products/1").json()["data"]["stock"]

        resp = user_client.post("/api/orders", json={
            "userId": "2",
            "products": [{"productId": "1", "quantity": 2}],
            "shippingAddress": "测试地址",
        })
        body = resp.json()
        assert resp.status_code == 201
        assert body["success"] is True
        assert body["data"]["status"] == "pending"
        assert body["data"]["totalAmount"] == 5999 * 2

        # 验证库存扣减
        after = user_client.get("/api/products/1").json()["data"]["stock"]
        assert after == before - 2

    def test_create_order_empty_products(self, user_client):
        """商品为空应拒绝"""
        resp = user_client.post("/api/orders", json={
            "userId": "2",
            "products": [],
            "shippingAddress": "地址",
        })
        assert resp.status_code == 400

    def test_create_order_user_not_exist(self, user_client):
        """用户不存在"""
        resp = user_client.post("/api/orders", json={
            "userId": "99999",
            "products": [{"productId": "1", "quantity": 1}],
            "shippingAddress": "地址",
        })
        assert resp.status_code == 400

    def test_create_order_product_not_exist(self, user_client):
        """商品不存在"""
        resp = user_client.post("/api/orders", json={
            "userId": "2",
            "products": [{"productId": "99999", "quantity": 1}],
            "shippingAddress": "地址",
        })
        assert resp.status_code == 400

    def test_create_order_insufficient_stock(self, user_client):
        """库存不足"""
        resp = user_client.post("/api/orders", json={
            "userId": "2",
            "products": [{"productId": "1", "quantity": 999999}],
            "shippingAddress": "地址",
        })
        body = resp.json()
        assert resp.status_code == 400
        assert "库存不足" in body["error"]


class TestUpdateOrderStatus:
    """订单状态流转"""

    @pytest.mark.parametrize("target_status", ORDER_STATUSES)
    def test_update_order_status(self, user_client, target_status):
        """五种状态均可成功设置为有效状态"""
        # 创建新订单用于测试
        create_resp = user_client.post("/api/orders", json={
            "userId": "2",
            "products": [{"productId": "2", "quantity": 1}],
            "shippingAddress": "状态测试地址",
        })
        order_id = create_resp.json()["data"]["id"]

        resp = user_client.put(f"/api/orders/{order_id}", json={"status": target_status})
        body = resp.json()
        assert resp.status_code == 200
        assert body["data"]["status"] == target_status

    def test_update_order_invalid_status(self, user_client):
        """无效状态值应拒绝"""
        resp = user_client.put("/api/orders/1", json={"status": "invalid_status"})
        body = resp.json()
        assert resp.status_code == 400
        assert "无效" in body["error"]

    def test_update_order_missing_status(self, user_client):
        """不传 status 字段"""
        resp = user_client.put("/api/orders/1", json={})
        assert resp.status_code == 400

    def test_update_order_not_found(self, user_client):
        """更新不存在的订单"""
        resp = user_client.put("/api/orders/99999", json={"status": "shipped"})
        assert resp.status_code == 404

    def test_full_status_flow(self, user_client):
        """完整状态流转：pending → processing → shipped → delivered"""
        create_resp = user_client.post("/api/orders", json={
            "userId": "2",
            "products": [{"productId": "3", "quantity": 1}],
            "shippingAddress": "流转测试地址",
        })
        order_id = create_resp.json()["data"]["id"]

        flow = ["processing", "shipped", "delivered"]
        for status in flow:
            resp = user_client.put(f"/api/orders/{order_id}", json={"status": status})
            assert resp.status_code == 200, f"状态流转到 {status} 失败"
            assert resp.json()["data"]["status"] == status


class TestDeleteOrder:
    """删除订单"""

    def test_delete_order_success(self, user_client):
        """删除成功"""
        create_resp = user_client.post("/api/orders", json={
            "userId": "2",
            "products": [{"productId": "2", "quantity": 1}],
            "shippingAddress": "待删除地址",
        })
        order_id = create_resp.json()["data"]["id"]

        resp = user_client.delete(f"/api/orders/{order_id}")
        body = resp.json()
        assert resp.status_code == 200
        assert body["success"] is True

        # 确认已删除
        resp2 = user_client.get(f"/api/orders/{order_id}")
        assert resp2.status_code == 404

    def test_delete_order_not_found(self, user_client):
        """删除不存在的订单"""
        resp = user_client.delete("/api/orders/99999")
        assert resp.status_code == 404
