import { NextResponse } from 'next/server';
import {
  fetchBaseRate,
  fetchCDRate,
  fetchBankLoanRate,
  fetchBankDepositRate,
  fetchHouseholdLoan,
  fetchBizLoan,
  fetchCPI,
} from '@/lib/ecos-api';

export const revalidate = 3600; // 1시간 캐시

export async function GET() {
  const [baseRate, cdRate, loanRate, depositRate, householdLoan, bizLoan, cpi] =
    await Promise.all([
      fetchBaseRate(24),
      fetchCDRate(12),
      fetchBankLoanRate(24),
      fetchBankDepositRate(24),
      fetchHouseholdLoan(36),
      fetchBizLoan(36),
      fetchCPI(24),
    ]);

  return NextResponse.json({
    success: true,
    fetchedAt: new Date().toISOString(),
    data: { baseRate, cdRate, loanRate, depositRate, householdLoan, bizLoan, cpi },
  });
}
