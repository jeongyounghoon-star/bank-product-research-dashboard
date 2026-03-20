import { NextResponse } from 'next/server';
import {
  buildHanaProduct,
  buildDaishinProduct,
  buildKnrecProduct,
  scrapeAllSolar,
} from '@/lib/solar-scraper';
import { SolarLoanProduct, SolarSourceMeta } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const scrapedAt = new Date().toISOString();

  try {
    const results = await scrapeAllSolar();

    const [hanaProduct, daishinProduct, knrecProduct] = await Promise.all([
      buildHanaProduct(results.hana),
      buildDaishinProduct(results.daishin),
      buildKnrecProduct(results.knrec),
    ]);

    // 에너지공단 참여은행 목록(knrec_partner)은 제외 — 스크래핑 상품만 반환
    const data: SolarLoanProduct[] = [hanaProduct, daishinProduct, knrecProduct];

    const sources: Record<string, SolarSourceMeta> = {
      hana_scrape: {
        count: 1,
        status: results.hana.success ? 'success' : 'failed',
        lastUpdated: results.hana.rateDate,
      },
      daishin_scrape: {
        count: 1,
        status: results.daishin.success ? 'success' : 'failed',
        lastUpdated: results.daishin.updatedAt,
      },
      knrec_scrape: {
        count: 1,
        status: results.knrec.success ? 'success' : 'failed',
        lastUpdated: results.knrec.noticeDate || scrapedAt,
      },
    };

    return NextResponse.json({
      success: true,
      data,
      meta: {
        total: data.length,
        scrapedAt,
        sources,
      },
    });
  } catch (err) {
    console.error('[solar-loans API 오류]', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
