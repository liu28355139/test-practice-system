import { type NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store';
import type { ApiResponse, Order } from '@/types';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const order = db.getOrderById(id);

    if (!order) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '订单不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse<Order>>(
      { success: true, data: order },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '获取订单详情失败' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { status } = body;

    const existingOrder = db.getOrderById(id);
    if (!existingOrder) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '订单不存在' },
        { status: 404 }
      );
    }

    const validStatuses: Order['status'][] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '无效的订单状态' },
        { status: 400 }
      );
    }

    const updatedOrder = db.updateOrder(id, { status });

    return NextResponse.json<ApiResponse<Order>>(
      { success: true, data: updatedOrder, message: '订单状态更新成功' },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '更新订单失败' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const deleted = db.deleteOrder(id);

    if (!deleted) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '订单不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse>(
      { success: true, message: '订单删除成功' },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '删除订单失败' },
      { status: 500 }
    );
  }
}
