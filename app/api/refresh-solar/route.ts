import { NextResponse } from 'next/server';
import { scrapeAllSolar } from '@/lib/solar-scraper';

export const dynamic = 'force-dynamic';

export async function GET() {
  const refreshedAt = new Date().toISOString();

  try {
    const results = await scrapeAllSolar();

    return NextResponse.json({
      success: true,
      refreshedAt,
      results: {
        hana: {
          success: results.hana.success,
          minRate: results.hana.minRate,
          maxRate: results.hana.maxRate,
          rateDate: results.hana.rateDate,
          error: results.hana.error,
        },
        daishin: {
          success: results.daishin.success,
          updatedAt: results.daishin.updatedAt,
          error: results.daishin.error,
        },
        knrec: {
          success: results.knrec.success,
          rate: results.knrec.rate,
          noticeDate: results.knrec.noticeDate,
          error: results.knrec.error,
        },
      },
    });
  } catch (err) {
    console.error('[refresh-solar API 오류]', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
