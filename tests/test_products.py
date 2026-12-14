"""商品管理测试 —— CRUD 全流程"""

import pytest


class TestGetProducts:
    """查询商品"""

    def test_list_products(self, client):
        """获取商品列表——默认分页"""
        resp = client.get("/api/products")
        body = resp.json()
        assert resp.status_code == 200
        assert body["success"] is True
        assert "items" in body["data"]
        assert body["data"]["total"] >= 3

    def test_list_products_with_pagination(self, client):
        """分页参数生效"""
        resp = client.get("/api/products?page=1&pageSize=2")
        body = resp.json()
        assert resp.status_code == 200
        assert len(body["data"]["items"]) <= 2
        assert body["data"]["page"] == 1
        assert body["data"]["pageSize"] == 2

    def test_list_products_filter_by_category(self, client):
        """按分类筛选"""
        resp = client.get("/api/products?category=电子产品")
        body = resp.json()
        assert all(p["category"] == "电子产品" for p in body["data"]["items"])

    def test_list_products_filter_by_status(self, client):
        """按状态筛选"""
        resp = client.get("/api/products?status=active")
        body = resp.json()
        assert all(p["status"] == "active" for p in body["data"]["items"])

    def test_list_products_search(self, client):
        """搜索商品名称"""
        resp = client.get("/api/products?search=笔记本")
        body = resp.json()
        assert any("笔记本" in p["name"] for p in body["data"]["items"])

    def test_get_product_by_id(self, client):
        """根据 ID 查询商品详情"""
        resp = client.get("/api/products/1")
        body = resp.json()
        assert resp.status_code == 200
        assert body["data"]["id"] == "1"

    def test_get_product_not_found(self, client):
        """商品不存在返回 404"""
        resp = client.get("/api/products/99999")
        body = resp.json()
        assert resp.status_code == 404
        assert "不存在" in body["error"]


class TestCreateProduct:
    """创建商品"""

    def test_create_product_success(self, admin_client):
        """管理员创建商品成功"""
        resp = admin_client.post("/api/products", json={
            "name": "测试商品-create",
            "description": "描述",
            "price": 199,
            "stock": 30,
            "category": "测试",
            "status": "active",
        })
        body = resp.json()
        assert resp.status_code == 201
        assert body["success"] is True
        assert body["data"]["name"] == "测试商品-create"
        # 清理
        admin_client.delete(f"/api/products/{body['data']['id']}")

    @pytest.mark.parametrize("payload,expected_msg", [
        ({"name": "", "description": "d", "price": 10, "stock": 10, "category": "c", "status": "active"}, "所有字段都是必填的"),
        ({"name": "test", "description": "d", "price": -5, "stock": 10, "category": "c", "status": "active"}, "价格不能为负数"),
        ({"name": "test", "description": "d", "price": 10, "stock": -3, "category": "c", "status": "active"}, "库存不能为负数"),
    ])
    def test_create_product_validation(self, admin_client, payload, expected_msg):
        """创建商品——参数校验"""
        resp = admin_client.post("/api/products", json=payload)
        body = resp.json()
        assert resp.status_code == 400
        assert expected_msg in body["error"]


class TestUpdateProduct:
    """更新商品"""

    def test_update_product_success(self, admin_client, sample_product):
        """更新商品信息"""
        resp = admin_client.put(f"/api/products/{sample_product['id']}", json={
            "name": "更新后的商品",
            "description": "更新描述",
            "price": 299,
            "stock": 20,
            "category": "更新分类",
            "status": "inactive",
        })
        body = resp.json()
        assert resp.status_code == 200
        assert body["data"]["name"] == "更新后的商品"
        assert body["data"]["status"] == "inactive"

    def test_update_product_not_found(self, admin_client):
        """更新不存在的商品返回 404"""
        resp = admin_client.put("/api/products/99999", json={
            "name": "x", "description": "x", "price": 1, "stock": 1, "category": "x", "status": "active",
        })
        assert resp.status_code == 404

    def test_update_product_negative_price(self, admin_client, sample_product):
        """更新价格为负数应拦截"""
        resp = admin_client.put(f"/api/products/{sample_product['id']}", json={
            "name": "x", "description": "x", "price": -1, "stock": 1, "category": "x", "status": "active",
        })
        body = resp.json()
        assert resp.status_code == 400
        assert "价格" in body["error"]


class TestDeleteProduct:
    """删除商品"""

    def test_delete_product_success(self, admin_client):
        """删除成功"""
        # 先创建一个
        resp = admin_client.post("/api/products", json={
            "name": "待删除", "description": "d", "price": 1, "stock": 1, "category": "c", "status": "active",
        })
        pid = resp.json()["data"]["id"]

        resp2 = admin_client.delete(f"/api/products/{pid}")
        body = resp2.json()
        assert resp2.status_code == 200
        assert body["success"] is True

        # 确认已删除
        resp3 = admin_client.get(f"/api/products/{pid}")
        assert resp3.status_code == 404

    def test_delete_product_not_found(self, admin_client):
        """删除不存在的商品返回 404"""
        resp = admin_client.delete("/api/products/99999")
        assert resp.status_code == 404
