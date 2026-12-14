import { type NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store';
import type { ApiResponse, Order, PaginatedResponse } from '@/types';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '10');
    const userId = searchParams.get('userId');
    const status = searchParams.get('status') as Order['status'] | null;

    let orders = db.getOrders();

    if (userId) {
      orders = orders.filter((o) => o.userId === userId);
    }
    if (status) {
      orders = orders.filter((o) => o.status === status);
    }

    orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = orders.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;
    const paginatedOrders = orders.slice(startIndex, startIndex + pageSize);

    return NextResponse.json<ApiResponse<PaginatedResponse<Order>>>(
      {
        success: true,
        data: {
          items: paginatedOrders,
          total,
          page,
          pageSize,
          totalPages,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '获取订单列表失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, products, shippingAddress } = body;

    if (!userId || !products || products.length === 0 || !shippingAddress) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '所有字段都是必填的' },
        { status: 400 }
      );
    }

    const user = db.getUserById(userId);
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '用户不存在' },
        { status: 400 }
      );
    }

    let totalAmount = 0;
    const validatedProducts = [];

    for (const item of products) {
      const product = db.getProductById(item.productId);
      if (!product) {
        return NextResponse.json<ApiResponse>(
          { success: false, error: `商品 ${item.productId} 不存在` },
          { status: 400 }
        );
      }
      if (product.stock < item.quantity) {
        return NextResponse.json<ApiResponse>(
          { success: false, error: `商品 ${product.name} 库存不足` },
          { status: 400 }
        );
      }
      totalAmount += product.price * item.quantity;
      validatedProducts.push({
        productId: item.productId,
        productName: product.name,
        quantity: item.quantity,
        price: product.price,
      });

      db.updateProduct(product.id, { stock: product.stock - item.quantity });
    }

    const newOrder: Order = {
      id: Date.now().toString(),
      userId,
      userName: user.username,
      products: validatedProducts,
      totalAmount,
      status: 'pending',
      shippingAddress,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.addOrder(newOrder);

    return NextResponse.json<ApiResponse<Order>>(
      { success: true, data: newOrder, message: '订单创建成功' },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '创建订单失败' },
      { status: 500 }
    );
  }
}
