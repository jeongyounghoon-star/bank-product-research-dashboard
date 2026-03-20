'use client';
import { useEffect, useState } from 'react';
import { LoanProduct } from '@/lib/types';
import ProductTable from '@/components/products/ProductTable';
import RateDistributionChart from '@/components/charts/RateDistributionChart';

type Tab = 'all' | 'savings_bank' | 'capital';

export default function PersonalLoansPage() {
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fetchedAt, setFetchedAt] = useState('');
  const [view, setView] = useState<'table' | 'chart'>('table');
  const [activeTab, setActiveTab] = useState<Tab>('all');

  useEffect(() => {
    fetch('/api/personal-loans')
      .then((r) => r.json())
      .then((d) => {
        setProducts(d.data ?? []);
        setFetchedAt(d.fetchedAt ?? '');
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const filteredProducts =
    activeTab === 'all'
      ? products
      : products.filter((p) => p.institutionType === activeTab);

  const byType = {
    savings_bank: products.filter((p) => p.institutionType === 'savings_bank'),
    capital:      products.filter((p) => p.institutionType === 'capital'),
  };

  const chartData = Object.entries(
    filteredProducts.reduce<Record<string, { min: number[]; max: number[] }>>((acc, p) => {
      acc[p.institutionName] ??= { min: [], max: [] };
      if (p.minRate > 0) acc[p.institutionName].min.push(p.minRate);
      if (p.maxRate > 0) acc[p.institutionName].max.push(p.maxRate);
      return acc;
    }, {})
  )
    .map(([name, { min, max }]) => ({
      name,
      minRate: min.length ? Math.min(...min) : 0,
      maxRate: max.length ? Math.max(...max) : 0,
    }))
    .filter((d) => d.maxRate > 0);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'all',          label: '전체' },
    { key: 'savings_bank', label: '저축은행' },
    { key: 'capital',      label: '여신전문(카드·캐피탈)' },
  ];

  const fetchedDate = fetchedAt ? fetchedAt.slice(0, 10) : '-';

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">개인대출 상품</h1>
          <p className="text-gray-500 mt-1 text-sm">
            금감원 FSS FinLife API — 저축은행·여신전문(카드·캐피탈) 신용대출
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setView('table')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'table' ? 'bg-blue-600 text-white' : 'bg-white border text-gray-600 hover:bg-gray-50'}`}
          >
            테이블
          </button>
          <button
            onClick={() => setView('chart')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'chart' ? 'bg-blue-600 text-white' : 'bg-white border text-gray-600 hover:bg-gray-50'}`}
          >
            차트
          </button>
        </div>
      </div>

      {/* 스크래핑 기준일 */}
      {!loading && products.length > 0 && (
        <div className="flex items-center gap-2 mb-4 text-xs text-gray-500 bg-gray-50 border rounded-lg px-3 py-2 w-fit">
          <span className="text-green-500">●</span>
          <span>FSS API 조회일: <strong className="text-gray-700">{fetchedDate}</strong></span>
          <span className="text-gray-300">|</span>
          <span>저축은행 {byType.savings_bank.length}개 · 여신전문 {byType.capital.length}개</span>
        </div>
      )}

      {/* 요약 카드 */}
      {!loading && products.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
          {[
            { label: '전체 상품', value: products.length },
            { label: '저축은행', value: byType.savings_bank.length },
            { label: '여신전문', value: byType.capital.length },
            { label: '금융기관 수', value: new Set(products.map((p) => p.institutionName)).size },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-xl border p-4">
              <div className="text-xs text-gray-500">{s.label}</div>
              <div className="text-2xl font-bold text-gray-900 mt-1">{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* 탭 */}
      <div className="flex gap-1 mb-6 border-b overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors border-b-2 -mb-px ${
              activeTab === tab.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex items-center gap-3 text-gray-500 py-12 justify-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          FSS API에서 개인대출 데이터를 불러오는 중...
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
          {error}
          <p className="mt-1 text-xs">.env.local 파일에 FSS_API_KEY가 설정되어 있는지 확인하세요.</p>
        </div>
      )}
      {!loading && !error && products.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <p className="text-yellow-800 font-medium">FSS API 데이터 없음</p>
          <p className="text-yellow-700 text-sm mt-1">
            <a href="https://finlife.fss.or.kr" className="underline" target="_blank" rel="noopener noreferrer">
              finlife.fss.or.kr
            </a>에서 API 키를 발급받고 .env.local에 FSS_API_KEY를 설정하세요.
          </p>
        </div>
      )}

      {!loading && filteredProducts.length > 0 && view === 'table' && (
        <ProductTable products={filteredProducts} type="loan" />
      )}
      {!loading && filteredProducts.length > 0 && view === 'chart' && (
        <RateDistributionChart
          data={chartData}
          title="기관별 개인대출 금리 범위 (최저금리 ~ 최고금리)"
        />
      )}
    </div>
  );
}
