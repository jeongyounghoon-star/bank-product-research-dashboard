import { NextResponse } from 'next/server';
import { fetchAllCreditLoans } from '@/lib/fss-api';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const products = await fetchAllCreditLoans();

    // 기준일: 조회 시각
    const fetchedAt = new Date().toISOString();

    return NextResponse.json({
      success: true,
      data: products,
      count: products.length,
      fetchedAt,
      source: 'FSS FinLife API (저축은행·여신전문)',
    });
  } catch (err) {
    console.error('[personal-loans API 오류]', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
