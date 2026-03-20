'use client';
import { useEffect, useState } from 'react';
import { DepositProduct } from '@/lib/types';
import ProductTable from '@/components/products/ProductTable';
import RateDistributionChart from '@/components/charts/RateDistributionChart';

export default function DepositsPage() {
  const [products, setProducts] = useState<DepositProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fetchedAt, setFetchedAt] = useState('');
  const [view, setView] = useState<'table' | 'chart'>('table');

  useEffect(() => {
    fetch('/api/deposits')
      .then((r) => r.json())
      .then((d) => {
        setProducts(d.data ?? []);
        // 가장 최근 updatedAt (FSS 조회 시각)
        const times = (d.data ?? []).map((p: DepositProduct) => p.updatedAt).filter(Boolean);
        if (times.length) setFetchedAt(times[0].slice(0, 10));
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const chartData = Object.entries(
    products.reduce<Record<string, { min: number[]; max: number[] }>>((acc, p) => {
      acc[p.institutionName] ??= { min: [], max: [] };
      if (p.minRate > 0) acc[p.institutionName].min.push(p.minRate);
      if (p.maxRate > 0) acc[p.institutionName].max.push(p.maxRate);
      return acc;
    }, {})
  ).map(([name, { min, max }]) => ({
    name,
    minRate: min.length ? Math.min(...min) : 0,
    maxRate: max.length ? Math.max(...max) : 0,
  })).filter((d) => d.maxRate > 0);

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">수신 상품</h1>
          <p className="text-gray-500 mt-1 text-sm">전국 은행/저축은행 예금·적금 상품 (FSS FinLife API + 수동입력)</p>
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
      {!loading && products.length > 0 && fetchedAt && (
        <div className="flex items-center gap-2 mb-4 text-xs text-gray-500 bg-gray-50 border rounded-lg px-3 py-2 w-fit">
          <span className="text-green-500">●</span>
          <span>FSS API 조회일: <strong className="text-gray-700">{fetchedAt}</strong></span>
          <span className="text-gray-300">|</span>
          <span>출처: 금감원 금융상품통합비교공시 (finlife.fss.or.kr)</span>
        </div>
      )}

      {/* 요약 */}
      {!loading && products.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
          {[
            { label: '전체 상품 수', value: products.length },
            { label: '정기예금', value: products.filter((p) => p.depositType === 'fixed_deposit').length },
            { label: '정기적금', value: products.filter((p) => p.depositType === 'installment_saving').length },
            { label: '금융기관 수', value: new Set(products.map((p) => p.institutionName)).size },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-xl border p-4">
              <div className="text-xs text-gray-500">{s.label}</div>
              <div className="text-2xl font-bold text-gray-900 mt-1">{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-3 text-gray-500 py-12 justify-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          FSS API에서 수신상품 데이터를 불러오는 중...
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
          <p className="text-yellow-800 font-medium">FSS API 키가 필요합니다</p>
          <p className="text-yellow-700 text-sm mt-1">
            <a href="https://finlife.fss.or.kr" className="underline" target="_blank" rel="noopener noreferrer">finlife.fss.or.kr</a>에서 API 키를 발급받고 .env.local에 설정하세요.
          </p>
          <code className="block mt-3 bg-yellow-100 rounded p-2 text-xs text-yellow-900">FSS_API_KEY=your_key_here</code>
        </div>
      )}

      {!loading && products.length > 0 && view === 'table' && (
        <ProductTable products={products} type="deposit" />
      )}

      {!loading && products.length > 0 && view === 'chart' && (
        <div className="space-y-6">
          <RateDistributionChart
            data={chartData}
            title="기관별 수신상품 금리 범위 (기본금리 ~ 최고 우대금리)"
          />
        </div>
      )}
    </div>
  );
}
