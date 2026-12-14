import type { User, Product, Order } from '@/types';

// 模拟数据库存储
class MockDatabase {
  private users: User[] = [
    {
      id: '1',
      username: 'admin',
      email: 'admin@test.com',
      role: 'admin',
      createdAt: new Date().toISOString(),
    },
    {
      id: '2',
      username: 'user',
      email: 'user@test.com',
      role: 'user',
      createdAt: new Date().toISOString(),
    },
  ];

  private passwords: Record<string, string> = {
    admin: 'admin123',
    user: 'user123',
  };

  private products: Product[] = [
    {
      id: '1',
      name: '笔记本电脑',
      description: '高性能商务笔记本电脑',
      price: 5999,
      stock: 100,
      category: '电子产品',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: '2',
      name: '机械键盘',
      description: 'RGB背光机械键盘',
      price: 299,
      stock: 200,
      category: '电子产品',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: '3',
      name: '鼠标',
      description: '无线蓝牙鼠标',
      price: 99,
      stock: 500,
      category: '电子产品',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  private orders: Order[] = [
    {
      id: '1',
      userId: '2',
      userName: 'user',
      products: [
        { productId: '1', productName: '笔记本电脑', quantity: 1, price: 5999 },
      ],
      totalAmount: 5999,
      status: 'pending',
      shippingAddress: '北京市朝阳区xxx街道xxx号',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: '2',
      userId: '2',
      userName: 'user',
      products: [
        { productId: '2', productName: '机械键盘', quantity: 2, price: 299 },
        { productId: '3', productName: '鼠标', quantity: 1, price: 99 },
      ],
      totalAmount: 697,
      status: 'processing',
      shippingAddress: '上海市浦东新区xxx路xxx号',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  // 用户相关方法
  getUsers(): User[] {
    return this.users;
  }

  getUserById(id: string): User | undefined {
    return this.users.find((u) => u.id === id);
  }

  getUserByUsername(username: string): User | undefined {
    return this.users.find((u) => u.username === username);
  }

  getUserByEmail(email: string): User | undefined {
    return this.users.find((u) => u.email === email);
  }

  validatePassword(username: string, password: string): boolean {
    return this.passwords[username] === password;
  }

  addUser(user: User, password: string): User {
    this.users.push(user);
    this.passwords[user.username] = password;
    return user;
  }

  // 商品相关方法
  getProducts(): Product[] {
    return this.products;
  }

  getProductById(id: string): Product | undefined {
    return this.products.find((p) => p.id === id);
  }

  addProduct(product: Product): Product {
    this.products.push(product);
    return product;
  }

  updateProduct(id: string, updates: Partial<Product>): Product | undefined {
    const index = this.products.findIndex((p) => p.id === id);
    if (index === -1) return undefined;
    this.products[index] = { ...this.products[index], ...updates, updatedAt: new Date().toISOString() };
    return this.products[index];
  }

  deleteProduct(id: string): boolean {
    const index = this.products.findIndex((p) => p.id === id);
    if (index === -1) return false;
    this.products.splice(index, 1);
    return true;
  }

  // 订单相关方法
  getOrders(): Order[] {
    return this.orders;
  }

  getOrderById(id: string): Order | undefined {
    return this.orders.find((o) => o.id === id);
  }

  getOrdersByUserId(userId: string): Order[] {
    return this.orders.filter((o) => o.userId === userId);
  }

  addOrder(order: Order): Order {
    this.orders.push(order);
    return order;
  }

  updateOrder(id: string, updates: Partial<Order>): Order | undefined {
    const index = this.orders.findIndex((o) => o.id === id);
    if (index === -1) return undefined;
    this.orders[index] = { ...this.orders[index], ...updates, updatedAt: new Date().toISOString() };
    return this.orders[index];
  }

  deleteOrder(id: string): boolean {
    const index = this.orders.findIndex((o) => o.id === id);
    if (index === -1) return false;
    this.orders.splice(index, 1);
    return true;
  }
}

// 单例模式
export const db = new MockDatabase();
