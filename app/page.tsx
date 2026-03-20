'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DepositProduct, LoanProduct } from '@/lib/types';
import RateDistributionChart from '@/components/charts/RateDistributionChart';

function calcStats(rates: number[]) {
  const valid = rates.filter((r) => r > 0);
  if (!valid.length) return { count: 0, minRate: 0, maxRate: 0, avgRate: 0 };
  const sorted = [...valid].sort((a, b) => a - b);
  return {
    count: valid.length,
    minRate: sorted[0],
    maxRate: sorted[sorted.length - 1],
    avgRate: +(valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2),
    q25: sorted[Math.floor(sorted.length * 0.25)],
    q75: sorted[Math.floor(sorted.length * 0.75)],
  };
}


export default function DashboardPage() {
  const [deposits, setDeposits] = useState<DepositProduct[]>([]);
  const [loans, setLoans] = useState<LoanProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/deposits').then((r) => r.json()),
      fetch('/api/loans').then((r) => r.json()),
    ])
      .then(([d, l]) => {
        setDeposits(d.data ?? []);
        setLoans(l.data ?? []);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const depositStats = calcStats(deposits.map((d) => d.maxRate));
  const loanStats = calcStats(loans.map((l) => l.minRate));

  const depositChartData = Object.entries(
    deposits.reduce<Record<string, number[]>>((acc, d) => {
      if (d.maxRate > 0) (acc[d.institutionName] ??= []).push(d.maxRate);
      return acc;
    }, {})
  )
    .map(([name, rates]) => ({ name, minRate: Math.min(...rates), maxRate: Math.max(...rates) }))
    .slice(0, 20);

  const loanChartData = Object.entries(
    loans.reduce<Record<string, { min: number[]; max: number[] }>>((acc, l) => {
      acc[l.institutionName] ??= { min: [], max: [] };
      if (l.minRate > 0) acc[l.institutionName].min.push(l.minRate);
      if (l.maxRate > 0) acc[l.institutionName].max.push(l.maxRate);
      return acc;
    }, {})
  )
    .map(([name, { min, max }]) => ({
      name,
      minRate: min.length ? Math.min(...min) : 0,
      maxRate: max.length ? Math.max(...max) : 0,
    }))
    .filter((d) => d.maxRate > 0)
    .slice(0, 20);

  const cards = [
    { label: '수신상품 수', value: deposits.length, sub: `최고금리 평균 ${depositStats.avgRate}%`, href: '/deposits' },
    { label: '개인사업자대출 상품', value: loans.filter(l => l.source !== 'manual').length, sub: `최저금리 평균 ${loanStats.avgRate}%`, href: '/loans' },
    { label: '참여 금융기관', value: new Set([...deposits, ...loans].map((p) => p.institutionName)).size, sub: '은행 + 캐피탈 + 저축은행', href: '/deposits' },
    { label: '개인대출 상품', value: loans.filter(l => l.source === 'fss_api' && l.loanTarget?.includes('개인')).length, sub: 'FSS 저축은행·카드사 신용대출', href: '/personal-loans' },
  ];

  return (
    <div className="p-4 md:p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">시장조사 대시보드</h1>
        <p className="text-gray-500 mt-1 text-sm">
          고금리 개인사업자대출 · 저금리 수신상품 개발을 위한 경쟁사 분석
        </p>
      </div>

      {loading && (
        <div className="flex items-center gap-3 text-gray-500 py-12 justify-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          데이터 불러오는 중...
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm mb-6">
          데이터 로드 오류: {error}
        </div>
      )}

      {!loading && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
            {cards.map((card) => (
              <Link key={card.label} href={card.href} className="bg-white rounded-xl border p-4 md:p-5 hover:shadow-md transition-shadow">
                <div className="text-xs text-gray-500 mb-1">{card.label}</div>
                <div className="text-2xl md:text-3xl font-bold text-gray-900">{card.value}</div>
                <div className="text-xs text-gray-400 mt-1">{card.sub}</div>
              </Link>
            ))}
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 md:p-5 mb-6 md:mb-8">
            <h2 className="font-semibold text-blue-900 mb-3 text-sm">시장 인사이트 (광주은행 관점)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 text-sm">
              <div>
                <div className="text-blue-700 font-medium mb-2">개인사업자대출 (목표: 고금리)</div>
                {loans.length > 0 ? (
                  <ul className="text-blue-800 space-y-1 text-xs">
                    <li>시장 최저금리: <strong>{loanStats.minRate}%</strong></li>
                    <li>시장 최고금리: <strong>{loanStats.maxRate}%</strong></li>
                    <li>평균 최저금리: <strong>{loanStats.avgRate}%</strong></li>
                    {'q75' in loanStats && <li>상위 25% 금리: <strong>{loanStats.q75}%</strong></li>}
                    <li className="text-blue-600 font-medium mt-2 border-t border-blue-200 pt-2">
                      → {loanStats.q75 ? loanStats.q75 : loanStats.avgRate}% 이상 구간을 목표로 상품 설계
                    </li>
                  </ul>
                ) : (
                  <p className="text-xs text-blue-600">대출 데이터를 수동으로 입력하거나 스크래핑 상태를 확인하세요.</p>
                )}
              </div>
              <div>
                <div className="text-blue-700 font-medium mb-2">수신상품 (목표: 저금리)</div>
                {deposits.length > 0 ? (
                  <ul className="text-blue-800 space-y-1 text-xs">
                    <li>시장 최저 우대금리: <strong>{depositStats.minRate}%</strong></li>
                    <li>시장 최고 우대금리: <strong>{depositStats.maxRate}%</strong></li>
                    <li>평균 우대금리: <strong>{depositStats.avgRate}%</strong></li>
                    {'q25' in depositStats && <li>하위 25% 금리: <strong>{depositStats.q25}%</strong></li>}
                    <li className="text-blue-600 font-medium mt-2 border-t border-blue-200 pt-2">
                      → {depositStats.q25 ? depositStats.q25 : depositStats.avgRate}% 이하 구간에서 경쟁력 있는 조건 설계
                    </li>
                  </ul>
                ) : (
                  <p className="text-xs text-blue-600">FSS API 키를 설정하면 수신상품 데이터가 표시됩니다.</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <RateDistributionChart
              data={depositChartData}
              title="기관별 수신상품 최고금리 범위 (상위 20개)"
            />
            <RateDistributionChart
              data={loanChartData}
              title="기관별 개인사업자대출 금리 범위 (상위 20개)"
            />
          </div>
        </>
      )}
    </div>
  );
}
