'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Product, Order, ApiResponse, PaginatedResponse } from '@/types';

export default function HomePage() {
  const router = useRouter();
  const { user, logout, isLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('products');

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login');
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">加载中...</p>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="bg-white border-b px-6 py-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold">软件测试练习系统</h1>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push('/test-platform')}>测试平台</Button>
          <span className="text-sm text-muted-foreground">
            {user.username} ({user.role === 'admin' ? '管理员' : '普通用户'})
          </span>
          <Button variant="outline" size="sm" onClick={logout}>退出</Button>
        </div>
      </header>
      <main className="max-w-6xl mx-auto p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="products">商品管理</TabsTrigger>
            <TabsTrigger value="orders">订单管理</TabsTrigger>
          </TabsList>
          <TabsContent value="products">
            <ProductManagement user={user} />
          </TabsContent>
          <TabsContent value="orders">
            <OrderManagement user={user} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function ProductManagement({ user }: { user: { role: string } }) {
  const [products, setProducts] = useState<PaginatedResponse<Product> | null>(null);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch('/api/products?page=1&pageSize=50');
      const data: ApiResponse<PaginatedResponse<Product>> = await res.json();
      if (data.success && data.data) setProducts(data.data);
      else setError(data.error || '加载失败');
    } catch {
      setError('网络错误');
    }
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除此商品？')) return;
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    const data: ApiResponse = await res.json();
    if (data.success) fetchProducts();
    else setError(data.error || '删除失败');
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>商品列表</CardTitle>
        {user.role === 'admin' && (
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditProduct(null); }}>
            <DialogTrigger asChild>
              <Button size="sm">新增商品</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editProduct ? '编辑商品' : '新增商品'}</DialogTitle>
              </DialogHeader>
              <ProductForm
                product={editProduct}
                onSuccess={() => { setDialogOpen(false); setEditProduct(null); fetchProducts(); }}
              />
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>
      <CardContent>
        {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>商品名称</TableHead>
              <TableHead>价格</TableHead>
              <TableHead>库存</TableHead>
              <TableHead>分类</TableHead>
              <TableHead>状态</TableHead>
              {user.role === 'admin' && <TableHead>操作</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {products?.items.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell>¥{p.price}</TableCell>
                <TableCell>{p.stock}</TableCell>
                <TableCell>{p.category}</TableCell>
                <TableCell>
                  <Badge variant={p.status === 'active' ? 'default' : 'secondary'}>
                    {p.status === 'active' ? '上架' : '下架'}
                  </Badge>
                </TableCell>
                {user.role === 'admin' && (
                  <TableCell className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => { setEditProduct(p); setDialogOpen(true); }}>编辑</Button>
                    <Button size="sm" variant="destructive" onClick={() => handleDelete(p.id)}>删除</Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {products?.items.length === 0 && (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">暂无商品</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function ProductForm({ product, onSuccess }: { product: Product | null; onSuccess: () => void }) {
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    price: product?.price?.toString() || '',
    stock: product?.stock?.toString() || '',
    category: product?.category || '',
    status: product?.status || 'active',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const body = {
      ...form,
      price: parseFloat(form.price),
      stock: parseInt(form.stock),
    };

    const url = product ? `/api/products/${product.id}` : '/api/products';
    const method = product ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data: ApiResponse = await res.json();
    if (data.success) onSuccess();
    else setError(data.error || '操作失败');
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <div className="space-y-2">
        <Label htmlFor="name">商品名称</Label>
        <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="desc">描述</Label>
        <Input id="desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="price">价格</Label>
          <Input id="price" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="stock">库存</Label>
          <Input id="stock" type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="category">分类</Label>
        <Input id="category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="status">状态</Label>
        <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="active">上架</SelectItem>
            <SelectItem value="inactive">下架</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? '保存中...' : product ? '更新商品' : '创建商品'}
      </Button>
    </form>
  );
}

const ORDER_STATUS_MAP: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
  pending: { label: '待处理', variant: 'secondary' },
  processing: { label: '处理中', variant: 'outline' },
  shipped: { label: '已发货', variant: 'default' },
  delivered: { label: '已签收', variant: 'default' },
  cancelled: { label: '已取消', variant: 'destructive' },
};

function OrderManagement({ user }: { user: { id: string; role: string } }) {
  const [orders, setOrders] = useState<PaginatedResponse<Order> | null>(null);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);

  const fetchOrders = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: '1', pageSize: '50' });
      if (user.role !== 'admin') params.set('userId', user.id);
      const res = await fetch(`/api/orders?${params}`);
      const data: ApiResponse<PaginatedResponse<Order>> = await res.json();
      if (data.success && data.data) setOrders(data.data);
      else setError(data.error || '加载失败');
    } catch {
      setError('网络错误');
    }
  }, [user]);

  const fetchProducts = useCallback(async () => {
    const res = await fetch('/api/products?page=1&pageSize=50');
    const data: ApiResponse<PaginatedResponse<Product>> = await res.json();
    if (data.success && data.data) setProducts(data.data.items);
  }, []);

  useEffect(() => { fetchOrders(); fetchProducts(); }, [fetchOrders, fetchProducts]);

  const handleStatusChange = async (id: string, status: string) => {
    const res = await fetch(`/api/orders/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const data: ApiResponse = await res.json();
    if (data.success) fetchOrders();
    else setError(data.error || '更新失败');
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除此订单？')) return;
    const res = await fetch(`/api/orders/${id}`, { method: 'DELETE' });
    const data: ApiResponse = await res.json();
    if (data.success) fetchOrders();
    else setError(data.error || '删除失败');
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>订单列表</CardTitle>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm">新增订单</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>新增订单</DialogTitle></DialogHeader>
            <OrderForm products={products} userId={user.id} onSuccess={() => { setDialogOpen(false); fetchOrders(); }} />
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>订单号</TableHead>
              <TableHead>用户</TableHead>
              <TableHead>商品</TableHead>
              <TableHead>金额</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>日期</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders?.items.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="font-mono text-xs">#{o.id}</TableCell>
                <TableCell>{o.userName}</TableCell>
                <TableCell className="text-sm">
                  {o.products.map((p) => `${p.productName}×${p.quantity}`).join(', ')}
                </TableCell>
                <TableCell>¥{o.totalAmount}</TableCell>
                <TableCell>
                  <Badge variant={ORDER_STATUS_MAP[o.status]?.variant || 'secondary'}>
                    {ORDER_STATUS_MAP[o.status]?.label || o.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {new Date(o.createdAt).toLocaleDateString('zh-CN')}
                </TableCell>
                <TableCell>
                  <div className="flex gap-1 flex-wrap">
                    {user.role === 'admin' && (
                      <Select value={o.status} onValueChange={(v) => handleStatusChange(o.id, v)}>
                        <SelectTrigger className="h-8 w-[90px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">待处理</SelectItem>
                          <SelectItem value="processing">处理中</SelectItem>
                          <SelectItem value="shipped">已发货</SelectItem>
                          <SelectItem value="delivered">已签收</SelectItem>
                          <SelectItem value="cancelled">已取消</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                    <Button size="sm" variant="destructive" className="h-8 text-xs" onClick={() => handleDelete(o.id)}>删除</Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {orders?.items.length === 0 && (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">暂无订单</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function OrderForm({ products, userId, onSuccess }: { products: Product[]; userId: string; onSuccess: () => void }) {
  const [selectedProducts, setSelectedProducts] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [shippingAddress, setShippingAddress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const addProduct = () => {
    setSelectedProducts([...selectedProducts, { productId: '', quantity: 1 }]);
  };

  const updateProduct = (index: number, field: string, value: string | number) => {
    const updated = [...selectedProducts];
    (updated[index] as Record<string, string | number>)[field] = value;
    setSelectedProducts(updated);
  };

  const removeProduct = (index: number) => {
    setSelectedProducts(selectedProducts.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (selectedProducts.length === 0) {
      setError('请至少添加一个商品');
      setLoading(false);
      return;
    }

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        products: selectedProducts,
        shippingAddress,
      }),
    });
    const data: ApiResponse = await res.json();
    if (data.success) onSuccess();
    else setError(data.error || '创建失败');
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <div className="space-y-2">
        <Label>商品列表</Label>
        {selectedProducts.map((sp, i) => (
          <div key={i} className="flex gap-2 items-center">
            <Select value={sp.productId} onValueChange={(v) => updateProduct(i, 'productId', v)}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="选择商品" />
              </SelectTrigger>
              <SelectContent>
                {products.filter((p) => p.status === 'active').map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name} (¥{p.price})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="number"
              min="1"
              value={sp.quantity}
              onChange={(e) => updateProduct(i, 'quantity', parseInt(e.target.value) || 1)}
              className="w-20"
            />
            <Button type="button" variant="ghost" size="sm" onClick={() => removeProduct(i)}>×</Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addProduct}>+ 添加商品</Button>
      </div>
      <div className="space-y-2">
        <Label htmlFor="address">收货地址</Label>
        <Input id="address" value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} required placeholder="请输入收货地址" />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? '创建中...' : '创建订单'}
      </Button>
    </form>
  );
}
