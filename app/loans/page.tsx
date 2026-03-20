'use client';
import { useEffect, useState } from 'react';
import { LoanProduct, SolarLoanProduct } from '@/lib/types';
import ProductTable from '@/components/products/ProductTable';
import RateDistributionChart from '@/components/charts/RateDistributionChart';
// ─────────────────────────────────────────────────────────────
// 태양광 source 배지 (스크래핑 3개만)
// ─────────────────────────────────────────────────────────────

const SOLAR_SOURCE_BADGE: Record<string, { label: string; bg: string; text: string }> = {
  hana_scrape:    { label: '하나은행 공시',     bg: 'bg-green-100', text: 'text-green-800' },
  daishin_scrape: { label: '대신저축은행 공시', bg: 'bg-gray-100',  text: 'text-gray-700' },
  knrec_scrape:   { label: '에너지공단 공시',   bg: 'bg-sky-100',   text: 'text-sky-800' },
};

function SourceBadge({ source }: { source: string }) {
  const cfg = SOLAR_SOURCE_BADGE[source];
  if (!cfg) return <span className="text-xs text-gray-400">{source}</span>;
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      {cfg.label}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// 태양광 상품 테이블 (스크래핑 3개)
// ─────────────────────────────────────────────────────────────

function SolarProductTable({ products }: { products: SolarLoanProduct[] }) {
  if (products.length === 0) {
    return <div className="text-center py-12 text-gray-400 text-sm">상품 데이터 없음</div>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="bg-gray-50 text-gray-600 text-xs">
            <th className="px-4 py-3 text-left font-medium">기관명</th>
            <th className="px-4 py-3 text-left font-medium">상품명</th>
            <th className="px-4 py-3 text-center font-medium">최저금리</th>
            <th className="px-4 py-3 text-center font-medium">최고금리</th>
            <th className="px-4 py-3 text-center font-medium">기준일</th>
            <th className="px-4 py-3 text-left font-medium">출처</th>
            <th className="px-4 py-3 text-left font-medium">특이사항</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {products.map((p) => (
            <tr key={p.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">{p.institutionName}</td>
              <td className="px-4 py-3 text-gray-700">
                <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer"
                  className="hover:text-blue-600 hover:underline">
                  {p.productName}
                </a>
              </td>
              <td className="px-4 py-3 text-center text-blue-700 font-semibold whitespace-nowrap">
                {p.minRate !== null ? `${p.minRate}%` : '영업점 문의'}
              </td>
              <td className="px-4 py-3 text-center text-red-600 font-semibold whitespace-nowrap">
                {p.maxRate !== null ? `${p.maxRate}%` : '영업점 문의'}
              </td>
              <td className="px-4 py-3 text-center text-gray-500 whitespace-nowrap text-xs">
                {p.updatedAt?.substring(0, 10) ?? '-'}
              </td>
              <td className="px-4 py-3"><SourceBadge source={p.source} /></td>
              <td className="px-4 py-3 text-gray-500 text-xs max-w-xs">{p.features ?? '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 메인 페이지
// ─────────────────────────────────────────────────────────────

type Tab = 'all' | 'bank' | 'capital' | 'savings_bank' | 'solar';

export default function LoansPage() {
  const [allProducts, setAllProducts] = useState<LoanProduct[]>([]);
  const [solarProducts, setSolarProducts] = useState<SolarLoanProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [solarLoading, setSolarLoading] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<'table' | 'chart'>('table');
  const [activeTab, setActiveTab] = useState<Tab>('all');
  // 스크래핑 기준일: KFB 상품의 updatedAt (YYYY-MM-01 형식)
  const [kfbPeriod, setKfbPeriod] = useState('');
  const [crefiaFetchedAt, setCrefiaFetchedAt] = useState('');

  useEffect(() => {
    fetch('/api/loans')
      .then((r) => r.json())
      .then((d) => {
        // 수동 입력 상품 제외 — 스크래핑 상품만 표시
        const scraped = (d.data ?? []).filter(
          (p: LoanProduct) => p.source !== 'manual'
        );
        setAllProducts(scraped);
        // KFB 기준일 (예: "2025-03-01" → "2025년 3월")
        const kfbProduct = scraped.find((p: LoanProduct) => p.source === 'kfb_scrape');
        if (kfbProduct?.updatedAt) {
          const d2 = new Date(kfbProduct.updatedAt);
          setKfbPeriod(`${d2.getFullYear()}년 ${d2.getMonth() + 1}월`);
        }
        // Crefia 조회일
        const crefiaProduct = scraped.find((p: LoanProduct) => p.source === 'crefia_scrape');
        if (crefiaProduct?.updatedAt) {
          setCrefiaFetchedAt(crefiaProduct.updatedAt.slice(0, 10));
        }
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  // 태양광 탭 선택 시 최초 한 번만 로드
  useEffect(() => {
    if (activeTab === 'solar' && solarProducts.length === 0 && !solarLoading) {
      setSolarLoading(true);
      fetch('/api/solar-loans')
        .then((r) => r.json())
        .then((d) => setSolarProducts(d.data ?? []))
        .catch((e) => setError(String(e)))
        .finally(() => setSolarLoading(false));
    }
  }, [activeTab, solarProducts.length, solarLoading]);

  const bySource = {
    kfb:    allProducts.filter((p) => p.source === 'kfb_scrape'),
    crefia: allProducts.filter((p) => p.source === 'crefia_scrape'),
  };

  // 탭 필터 (전체·기관 유형별)
  const filteredProducts =
    activeTab === 'all' || activeTab === 'solar'
      ? allProducts
      : allProducts.filter((p) => p.institutionType === activeTab);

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
    { key: 'bank',         label: '은행' },
    { key: 'capital',      label: '캐피탈' },
    { key: 'savings_bank', label: '저축은행' },
    { key: 'solar',        label: '☀ 태양광·신재생' },
  ];

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">개인사업자대출 상품</h1>
          <p className="text-gray-500 mt-1 text-sm">
            은행연합회 소상공인대출 공시 + 여신금융협회 캐피탈 공시
          </p>
        </div>
        {activeTab !== 'solar' && (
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
        )}
      </div>

      {/* 스크래핑 기준일 */}
      {!loading && allProducts.length > 0 && activeTab !== 'solar' && (
        <div className="flex flex-wrap items-center gap-3 mb-4">
          {kfbPeriod && (
            <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 border rounded-lg px-3 py-2">
              <span className="text-purple-500">●</span>
              <span>은행연합회 공시 기준: <strong className="text-gray-700">{kfbPeriod}</strong></span>
            </div>
          )}
          {crefiaFetchedAt && (
            <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 border rounded-lg px-3 py-2">
              <span className="text-orange-500">●</span>
              <span>여신금융협회 조회일: <strong className="text-gray-700">{crefiaFetchedAt}</strong></span>
            </div>
          )}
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

      {/* ── 태양광 탭 ── */}
      {activeTab === 'solar' && (
        <>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-sm text-amber-900">
            <p className="font-medium mb-1">※ 태양광 담보대출은 공개 비교공시 대상이 아닙니다.</p>
            <p className="text-xs leading-relaxed text-amber-800">
              하나은행·대신저축은행은 공시 페이지에서 직접 스크래핑한 데이터입니다.
              에너지공단 금융지원사업은 분기별 고시금리(최근 1.75%)를 공지 게시물에서 파싱합니다.
              금리·한도는 신용등급·사업규모에 따라 상이합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 mb-4">
            {Object.values(SOLAR_SOURCE_BADGE).map((cfg) => (
              <span key={cfg.label}
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
                {cfg.label}
              </span>
            ))}
          </div>
          {solarLoading && (
            <div className="flex items-center gap-3 text-gray-500 py-12 justify-center">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              태양광 대출 데이터 수집 중...
            </div>
          )}
          {!solarLoading && <SolarProductTable products={solarProducts} />}
        </>
      )}

      {/* ── 일반 탭 (전체·은행·캐피탈·저축은행) ── */}
      {activeTab !== 'solar' && (
        <>
          {/* 데이터 소스 상태 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 mb-6">
            {[
              { label: '은행연합회 (은행)',     count: bySource.kfb.length },
              { label: '여신금융협회 (캐피탈)', count: bySource.crefia.length },
            ].map((s) => (
              <div key={s.label} className="bg-white rounded-xl border p-4 flex items-center gap-3">
                <div className={`w-2.5 h-2.5 rounded-full ${s.count > 0 ? 'bg-green-500' : 'bg-yellow-400'}`} />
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
          {!loading && filteredProducts.length === 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center text-sm">
              <p className="text-yellow-800 font-medium mb-2">스크래핑 데이터가 없습니다</p>
              <p className="text-yellow-700 text-xs">
                은행연합회/여신금융협회 사이트 구조 변경 또는 네트워크 오류일 수 있습니다.
              </p>
            </div>
          )}
          {!loading && filteredProducts.length > 0 && view === 'table' && (
            <ProductTable products={filteredProducts} type="loan" />
          )}
          {!loading && filteredProducts.length > 0 && view === 'chart' && (
            <RateDistributionChart
              data={chartData}
              title="기관별 개인사업자대출 금리 범위 (최저금리 ~ 최고금리)"
            />
          )}
        </>
      )}
    </div>
  );
}
