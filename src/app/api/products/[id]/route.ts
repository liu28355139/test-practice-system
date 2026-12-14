import { type NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store';
import type { ApiResponse, Product } from '@/types';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const product = db.getProductById(id);

    if (!product) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '商品不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse<Product>>(
      { success: true, data: product },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '获取商品详情失败' },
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
    const { name, description, price, stock, category, status } = body;

    const existingProduct = db.getProductById(id);
    if (!existingProduct) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '商品不存在' },
        { status: 404 }
      );
    }

    if (price !== undefined && price < 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '价格不能为负数' },
        { status: 400 }
      );
    }

    if (stock !== undefined && stock < 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '库存不能为负数' },
        { status: 400 }
      );
    }

    const updatedProduct = db.updateProduct(id, {
      name,
      description,
      price,
      stock,
      category,
      status,
    });

    return NextResponse.json<ApiResponse<Product>>(
      { success: true, data: updatedProduct, message: '商品更新成功' },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '更新商品失败' },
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
    const deleted = db.deleteProduct(id);

    if (!deleted) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '商品不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse>(
      { success: true, message: '商品删除成功' },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '删除商品失败' },
      { status: 500 }
    );
  }
}
