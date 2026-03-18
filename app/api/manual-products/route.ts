import { NextRequest, NextResponse } from 'next/server';
import { readManualProducts, upsertManualProduct, deleteManualProduct } from '@/lib/manual-store';
import { ManualProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const products = readManualProducts();
  return NextResponse.json({ success: true, data: products });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ManualProduct;
    if (!body.productName || !body.institutionName) {
      return NextResponse.json({ success: false, error: '상품명과 기관명은 필수입니다.' }, { status: 400 });
    }
    const saved = upsertManualProduct(body);
    return NextResponse.json({ success: true, data: saved });
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ success: false, error: 'id 필요' }, { status: 400 });
  const ok = deleteManualProduct(id);
  return NextResponse.json({ success: ok });
}
