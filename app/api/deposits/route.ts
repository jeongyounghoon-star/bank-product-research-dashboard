import { NextResponse } from 'next/server';
import { fetchAllDeposits } from '@/lib/fss-api';
import { readManualProducts } from '@/lib/manual-store';
import { DepositProduct, ManualProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';

function manualToDeposit(m: ManualProduct): DepositProduct {
  return {
    id: m.id,
    institutionCode: m.institutionCode,
    institutionName: m.institutionName,
    institutionType: m.institutionType,
    productName: m.productName,
    source: 'manual',
    updatedAt: m.updatedAt,
    category: 'deposit',
    depositType: m.depositType ?? 'fixed_deposit',
    joinWay: m.joinWay ?? '',
    joinTarget: m.joinTarget,
    joinLimit: m.joinLimit,
    options: m.options ?? [],
    minRate: m.minRate,
    maxRate: m.maxRate,
    features: m.features,
  };
}

export async function GET() {
  try {
    const [apiProducts, manualAll] = await Promise.allSettled([
      fetchAllDeposits(),
      Promise.resolve(readManualProducts()),
    ]);

    const result: DepositProduct[] = [];

    if (apiProducts.status === 'fulfilled') result.push(...apiProducts.value);
    if (manualAll.status === 'fulfilled') {
      const manualDeposits = manualAll.value
        .filter((m) => m.category === 'deposit')
        .map(manualToDeposit);
      result.push(...manualDeposits);
    }

    return NextResponse.json({ success: true, data: result, count: result.length });
  } catch (err) {
    console.error('[deposits API 오류]', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
