import { NextResponse } from 'next/server';
import { fetchKfbBusinessLoans } from '@/lib/kfb-scraper';
import { fetchCrefiaCapitalLoans } from '@/lib/crefia-scraper';
import { fetchAllCreditLoans } from '@/lib/fss-api';
import { readManualProducts } from '@/lib/manual-store';
import { LoanProduct, ManualProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';

function manualToLoan(m: ManualProduct): LoanProduct {
  return {
    id: m.id,
    institutionCode: m.institutionCode,
    institutionName: m.institutionName,
    institutionType: m.institutionType,
    productName: m.productName,
    source: 'manual',
    updatedAt: m.updatedAt,
    category: 'loan',
    loanTarget: m.loanTarget ?? '개인사업자',
    loanType: m.loanType ?? 'credit',
    loanPurpose: m.loanPurpose,
    minRate: m.minRate,
    maxRate: m.maxRate,
    avgRate: m.avgRate,
    repaymentMethod: m.repaymentMethod,
    requirements: m.requirements,
    features: m.features,
  };
}

export async function GET() {
  try {
    const [kfbResult, crefiaResult, fssCredResult, manualAll] = await Promise.allSettled([
      fetchKfbBusinessLoans(),        // 은행연합회: 은행 개인사업자대출 (1금융권)
      fetchCrefiaCapitalLoans(),       // 여신금융협회: 캐피탈 개인사업자대출 (2금융권)
      fetchAllCreditLoans(),           // FSS: 저축은행+카드사 신용대출 (2금융권)
      Promise.resolve(readManualProducts()),
    ]);

    const result: LoanProduct[] = [];

    if (kfbResult.status === 'fulfilled') result.push(...kfbResult.value);
    if (crefiaResult.status === 'fulfilled') result.push(...crefiaResult.value);
    if (fssCredResult.status === 'fulfilled') result.push(...fssCredResult.value);
    if (manualAll.status === 'fulfilled') {
      result.push(...manualAll.value.filter((m) => m.category === 'loan').map(manualToLoan));
    }

    // 중복 제거 (기관명+상품명 기준)
    const seen = new Set<string>();
    const deduped = result.filter((p) => {
      const key = `${p.institutionName}|${p.productName}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return NextResponse.json({ success: true, data: deduped, count: deduped.length });
  } catch (err) {
    console.error('[loans API 오류]', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
