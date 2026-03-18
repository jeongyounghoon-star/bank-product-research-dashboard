'use client';
import { useEffect, useState } from 'react';
import { LoanProduct } from '@/lib/types';
import ProductTable from '@/components/products/ProductTable';
import RateDistributionChart from '@/components/charts/RateDistributionChart';

export default function LoansPage() {
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState<'table' | 'chart'>('table');

  useEffect(() => {
    fetch('/api/loans')
      .then((r) => r.json())
      .then((d) => setProducts(d.data ?? []))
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

  // 출처별 구분
  const bySource = {
    kfb: products.filter((p) => p.source === 'kfb_scrape'),
    crefia: products.filter((p) => p.source === 'crefia_scrape'),
    manual: products.filter((p) => p.source === 'manual'),
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">개인사업자대출 상품</h1>
          <p className="text-gray-500 mt-1 text-sm">
            은행연합회 소상공인대출 공시 + 여신금융협회 캐피탈 공시 + 수동입력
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

      {/* 데이터 소스 상태 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4 mb-6">
        {[
          { label: '은행연합회 (은행)', count: bySource.kfb.length, status: bySource.kfb.length > 0 ? 'ok' : 'empty', color: 'purple' },
          { label: '여신금융협회 (캐피탈)', count: bySource.crefia.length, status: bySource.crefia.length > 0 ? 'ok' : 'empty', color: 'orange' },
          { label: '수동 입력', count: bySource.manual.length, status: 'ok', color: 'green' },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl border p-4 flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${s.status === 'ok' && s.count > 0 ? 'bg-green-500' : 'bg-yellow-400'}`} />
            <div>
              <div className="text-xs text-gray-500">{s.label}</div>
              <div className="font-semibold text-gray-900">{s.count}개 상품</div>
            </div>
          </div>
        ))}
      </div>

      {loading && (
        <div className="flex items-center gap-3 text-gray-500 py-12 justify-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          은행연합회, 여신금융협회 데이터 수집 중...
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
          {error}
        </div>
      )}

      {!loading && products.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center text-sm">
          <p className="text-yellow-800 font-medium mb-2">스크래핑 데이터가 없습니다</p>
          <p className="text-yellow-700 text-xs">
            은행연합회/여신금융협회 사이트 구조 변경 또는 네트워크 오류일 수 있습니다.<br />
            수동 입력 탭에서 직접 상품 데이터를 입력할 수 있습니다.
          </p>
        </div>
      )}

      {!loading && products.length > 0 && view === 'table' && (
        <ProductTable products={products} type="loan" />
      )}

      {!loading && products.length > 0 && view === 'chart' && (
        <RateDistributionChart
          data={chartData}
          title="기관별 개인사업자대출 금리 범위 (최저금리 ~ 최고금리)"
        />
      )}
    </div>
  );
}
