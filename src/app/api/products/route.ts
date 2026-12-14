import { type NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/store';
import type { ApiResponse, Product, PaginatedResponse } from '@/types';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '10');
    const category = searchParams.get('category');
    const status = searchParams.get('status') as 'active' | 'inactive' | null;
    const search = searchParams.get('search');

    let products = db.getProducts();

    if (category) {
      products = products.filter((p) => p.category === category);
    }
    if (status) {
      products = products.filter((p) => p.status === status);
    }
    if (search) {
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(search.toLowerCase()) ||
          p.description.toLowerCase().includes(search.toLowerCase())
      );
    }

    const total = products.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;
    const paginatedProducts = products.slice(startIndex, startIndex + pageSize);

    return NextResponse.json<ApiResponse<PaginatedResponse<Product>>>(
      {
        success: true,
        data: {
          items: paginatedProducts,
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
      { success: false, error: error instanceof Error ? error.message : '获取商品列表失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, price, stock, category, status } = body;

    if (!name || !description || price === undefined || stock === undefined || !category || !status) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '所有字段都是必填的' },
        { status: 400 }
      );
    }

    if (price < 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '价格不能为负数' },
        { status: 400 }
      );
    }

    if (stock < 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: '库存不能为负数' },
        { status: 400 }
      );
    }

    const newProduct: Product = {
      id: Date.now().toString(),
      name,
      description,
      price,
      stock,
      category,
      status,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.addProduct(newProduct);

    return NextResponse.json<ApiResponse<Product>>(
      { success: true, data: newProduct, message: '商品创建成功' },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : '创建商品失败' },
      { status: 500 }
    );
  }
}
