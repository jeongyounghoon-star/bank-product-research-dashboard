import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const refreshedAt = new Date().toISOString();

  try {
    // 각 API 직접 재호출 (cache: 'no-store' 로 최신 데이터 수집)
    const [ratesRes, businessRes, regionalRes] = await Promise.allSettled([
      fetch(`${process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3001'}/api/market/rates`, {
        cache: 'no-store',
      }).then((r) => r.json()),
      fetch(`${process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3001'}/api/market/business-stats`, {
        cache: 'no-store',
      }).then((r) => r.json()),
      fetch(`${process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3001'}/api/market/regional`, {
        cache: 'no-store',
      }).then((r) => r.json()),
    ]);

    return NextResponse.json({
      success: true,
      refreshedAt,
      results: {
        rates:    { success: ratesRes.status    === 'fulfilled', ...(ratesRes.status    === 'fulfilled' ? { fetchedAt: ratesRes.value.fetchedAt }    : { error: String((ratesRes    as PromiseRejectedResult).reason) }) },
        business: { success: businessRes.status === 'fulfilled', ...(businessRes.status === 'fulfilled' ? { fetchedAt: businessRes.value.fetchedAt } : { error: String((businessRes as PromiseRejectedResult).reason) }) },
        regional: { success: regionalRes.status === 'fulfilled', ...(regionalRes.status === 'fulfilled' ? { fetchedAt: regionalRes.value.fetchedAt } : { error: String((regionalRes as PromiseRejectedResult).reason) }) },
      },
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err), refreshedAt }, { status: 500 });
  }
}
