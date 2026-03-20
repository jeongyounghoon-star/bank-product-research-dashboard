'use client';
import { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Cell,
} from 'recharts';
import { LoanProduct, DepositProduct } from '@/lib/types';

// ─────────────────────────────────────────────────────────────
// 공통 유틸
// ─────────────────────────────────────────────────────────────

function pct(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  return +(sorted[Math.min(Math.floor(sorted.length * p), sorted.length - 1)]).toFixed(2);
}

function avg(arr: number[]): number {
  return arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : 0;
}

const BAR_COLORS = ['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#f43f5e', '#a78bfa'];

const TYPE_LABELS: Record<string, string> = {
  bank: '은행',
  capital: '캐피탈',
  savings_bank: '저축은행',
  insurance: '보험',
};

// ─────────────────────────────────────────────────────────────
// 여신(대출) 분석 패널
// ─────────────────────────────────────────────────────────────

const LOAN_BANDS = [
  { label: '5% 미만',  min: 0,  max: 5   },
  { label: '5~7%',     min: 5,  max: 7   },
  { label: '7~9%',     min: 7,  max: 9   },
  { label: '9~11%',    min: 9,  max: 11  },
  { label: '11~14%',   min: 11, max: 14  },
  { label: '14% 이상', min: 14, max: 9999 },
];

function LoanAnalysis({ products }: { products: LoanProduct[] }) {
  const minRates = products.map((p) => p.minRate).filter((r) => r > 0).sort((a, b) => a - b);
  const maxRates = products.map((p) => p.maxRate).filter((r) => r > 0).sort((a, b) => a - b);

  const p25 = pct(minRates, 0.25);
  const p50 = pct(minRates, 0.5);
  const p75 = pct(minRates, 0.75);
  const p90 = pct(minRates, 0.9);
  const mktAvg  = avg(minRates);
  const mktMin  = minRates[0] ?? 0;
  const mktMax  = maxRates[maxRates.length - 1] ?? 0;
  const instCount = new Set(products.map((p) => p.institutionName)).size;
  const spreads = products
    .filter((p) => p.minRate > 0 && p.maxRate > 0)
    .map((p) => +(p.maxRate - p.minRate).toFixed(2));
  const avgSpread = avg(spreads);

  // 기관 유형별
  const byType: Record<string, number[]> = {};
  for (const p of products) {
    if (p.minRate > 0) (byType[p.institutionType] ??= []).push(p.minRate);
  }
  const typeData = Object.entries(byType)
    .map(([type, rates]) => ({ name: TYPE_LABELS[type] ?? type, avg: avg(rates), count: rates.length }))
    .sort((a, b) => a.avg - b.avg);

  // 금리 구간 분포
  const bandData = LOAN_BANDS.map((b) => ({
    label: b.label,
    count: products.filter((p) => p.minRate >= b.min && p.minRate < b.max).length,
  }));
  const maxBandCount = Math.max(...bandData.map((b) => b.count));

  return (
    <div className="space-y-8">
      {/* 섹션 헤더 */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4">
        <p className="text-xs text-blue-700 font-semibold uppercase tracking-wider mb-0.5">여신 (대출)</p>
        <p className="text-sm text-blue-900">
          개인사업자 담보·신용·보증 대출 — <strong>최저금리</strong> 기준 분석
        </p>
      </div>

      {/* 1. 핵심 지표 */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">핵심 시장 지표 <span className="font-normal text-gray-400">(최저금리 기준)</span></h3>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {[
            { label: '조회 상품 수',       value: `${products.length}개` },
            { label: '참여 기관 수',       value: `${instCount}개` },
            { label: '시장 최저금리',      value: `${mktMin}%`,     note: '여신 최저금리 최솟값' },
            { label: '시장 최고금리',      value: `${mktMax}%`,     note: '여신 최고금리 최댓값' },
            { label: '평균 여신 최저금리', value: `${mktAvg}%`,     note: '전체 평균' },
            { label: '평균 금리 스프레드', value: `${avgSpread}%p`, note: '최고-최저 차이' },
          ].map((item) => (
            <div key={item.label} className="bg-white border rounded-xl p-3">
              <div className="text-xs text-gray-400">{item.label}</div>
              <div className="text-xl font-bold text-gray-900 mt-0.5">{item.value}</div>
              {item.note && <div className="text-xs text-gray-400 mt-0.5">{item.note}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* 2. 금리 분위 */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          여신 금리 분위 <span className="font-normal text-gray-400">(최저금리 기준)</span>
        </h3>
        <div className="bg-white border rounded-xl p-5">
          <div className="grid grid-cols-4 gap-4 mb-5">
            {[
              { label: 'P25 · 하위 25%', value: p25, color: 'text-green-600',  sub: '저금리 기준선' },
              { label: 'P50 · 중앙값',   value: p50, color: 'text-blue-600',   sub: '시장 중간금리' },
              { label: 'P75 · 상위 25%', value: p75, color: 'text-orange-500', sub: '고금리 기준선' },
              { label: 'P90 · 상위 10%', value: p90, color: 'text-red-600',    sub: '초고금리 기준' },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <div className="text-xs text-gray-500 mb-1">{item.label}</div>
                <div className={`text-2xl font-bold ${item.color}`}>{item.value}%</div>
                <div className="text-xs text-gray-400 mt-0.5">{item.sub}</div>
              </div>
            ))}
          </div>
          {/* 분위 바 */}
          {minRates.length > 0 && (() => {
            const scale = (v: number) =>
              ((v - mktMin) / ((mktMax - mktMin) || 1)) * 100;
            return (
              <>
                <div className="relative h-5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="absolute top-0 h-full bg-blue-200"
                    style={{ left: `${scale(p25)}%`, width: `${scale(p75) - scale(p25)}%` }}
                  />
                  <div
                    className="absolute top-0 h-full w-0.5 bg-blue-600"
                    style={{ left: `${scale(p50)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>최저 {mktMin}%</span>
                  <span className="text-blue-500">← P25~P75 중간 50% 구간 →</span>
                  <span>최고(여신) {mktMax}%</span>
                </div>
              </>
            );
          })()}
        </div>
      </section>

      {/* 3. 기관 유형별 + 4. 구간 분포 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            기관 유형별 평균 여신 최저금리
          </h3>
          <div className="bg-white border rounded-xl p-4">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={typeData} layout="vertical" margin={{ left: 20, right: 35 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={55} />
                <Tooltip formatter={(v) => [`${v}%`, '평균 여신 최저금리']} />
                <Bar dataKey="avg" radius={[0, 4, 4, 0]}>
                  {typeData.map((_, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-2 space-y-1">
              {typeData.map((d) => (
                <div key={d.name} className="flex justify-between text-xs text-gray-500">
                  <span>{d.name}</span>
                  <span>{d.avg}% · {d.count}개 상품</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            여신 금리 구간별 상품 분포 <span className="font-normal text-gray-400">(최저금리 기준)</span>
          </h3>
          <div className="bg-white border rounded-xl p-4">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={bandData} margin={{ left: 0, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v}개`, '상품 수']} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {bandData.map((d, i) => (
                    <Cell key={i} fill={d.count === maxBandCount ? '#6366f1' : '#c7d2fe'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 5. 기관별 여신 금리 범위 */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">기관별 여신 금리 범위</h3>
        <div className="bg-white border rounded-xl p-4 overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead>
              <tr className="text-gray-500 border-b">
                <th className="text-left pb-2 pr-4">기관명</th>
                <th className="text-center pb-2 px-3">유형</th>
                <th className="text-center pb-2 px-3">여신 최저금리</th>
                <th className="text-center pb-2 px-3">여신 최고금리</th>
                <th className="text-center pb-2 px-3">스프레드</th>
                <th className="text-center pb-2 px-3">상품 수</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(
                products.reduce<Record<string, { type: string; min: number[]; max: number[] }>>((acc, p) => {
                  acc[p.institutionName] ??= { type: p.institutionType, min: [], max: [] };
                  if (p.minRate > 0) acc[p.institutionName].min.push(p.minRate);
                  if (p.maxRate > 0) acc[p.institutionName].max.push(p.maxRate);
                  return acc;
                }, {})
              )
                .map(([name, d]) => ({
                  name,
                  type: TYPE_LABELS[d.type] ?? d.type,
                  minRate: d.min.length ? Math.min(...d.min) : 0,
                  maxRate: d.max.length ? Math.max(...d.max) : 0,
                  count: Math.max(d.min.length, d.max.length),
                }))
                .sort((a, b) => a.minRate - b.minRate)
                .map((row) => (
                  <tr key={row.name} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="py-1.5 pr-4 font-medium text-gray-800">{row.name}</td>
                    <td className="py-1.5 px-3 text-center text-gray-500">{row.type}</td>
                    <td className="py-1.5 px-3 text-center text-blue-600 font-medium">
                      {row.minRate > 0 ? `${row.minRate}%` : '-'}
                    </td>
                    <td className="py-1.5 px-3 text-center text-red-500 font-medium">
                      {row.maxRate > 0 ? `${row.maxRate}%` : '-'}
                    </td>
                    <td className="py-1.5 px-3 text-center text-gray-600">
                      {row.minRate > 0 && row.maxRate > 0
                        ? `${(row.maxRate - row.minRate).toFixed(2)}%p`
                        : '-'}
                    </td>
                    <td className="py-1.5 px-3 text-center text-gray-500">{row.count}개</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. 포지셔닝 제안 */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">여신 신상품 포지셔닝 제안</h3>
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm mb-4">
            <div className="bg-white rounded-lg p-3 border border-indigo-100">
              <div className="text-xs text-green-600 font-medium mb-1">저금리 경쟁 구간 (P25 이하)</div>
              <div className="text-2xl font-bold text-green-700">{p25}% 이하</div>
              <div className="text-xs text-gray-500 mt-1">진입 시 가격 경쟁 심화 · 수익성 주의</div>
            </div>
            <div className="bg-white rounded-lg p-3 border-2 border-indigo-400 shadow-sm">
              <div className="text-xs text-indigo-700 font-semibold mb-1">권장 포지셔닝 (P50~P75)</div>
              <div className="text-2xl font-bold text-indigo-800">{p50}% ~ {p75}%</div>
              <div className="text-xs text-gray-500 mt-1">수익성·경쟁력 균형 최적 구간</div>
            </div>
            <div className="bg-white rounded-lg p-3 border border-indigo-100">
              <div className="text-xs text-orange-600 font-medium mb-1">고금리 특화 (P75 초과)</div>
              <div className="text-2xl font-bold text-orange-600">{p75}% 초과</div>
              <div className="text-xs text-gray-500 mt-1">고위험 차주 특수 목적 · 별도 리스크 관리</div>
            </div>
          </div>
          <div className="text-xs text-indigo-800 bg-indigo-100 rounded-lg px-3 py-2">
            시장 평균 여신 최저금리 <strong>{mktAvg}%</strong> 기준으로,
            P50~P75 구간(<strong>{p50}%~{p75}%</strong>)이 광주은행 여신 신상품 권장 포지셔닝입니다.
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 수신(예금·적금) 분석 패널
// ─────────────────────────────────────────────────────────────

const DEPOSIT_BANDS = [
  { label: '2% 미만',  min: 0,  max: 2   },
  { label: '2~3%',     min: 2,  max: 3   },
  { label: '3~4%',     min: 3,  max: 4   },
  { label: '4~5%',     min: 4,  max: 5   },
  { label: '5% 이상',  min: 5,  max: 9999 },
];

const DEPOSIT_TYPE_LABELS: Record<string, string> = {
  fixed_deposit:       '정기예금',
  installment_saving:  '정기적금',
  free_saving:         '자유적금',
};

function DepositAnalysis({ products }: { products: DepositProduct[] }) {
  // 수신 분석의 핵심 지표는 최고 우대금리(maxRate)
  const maxRates = products.map((p) => p.maxRate).filter((r) => r > 0).sort((a, b) => a - b);
  const basicRates = products.map((p) => p.minRate).filter((r) => r > 0).sort((a, b) => a - b);

  const p25 = pct(maxRates, 0.25);
  const p50 = pct(maxRates, 0.5);
  const p75 = pct(maxRates, 0.75);
  const p90 = pct(maxRates, 0.9);
  const mktAvg     = avg(maxRates);
  const mktMaxRate = maxRates[maxRates.length - 1] ?? 0;
  const mktMinRate = maxRates[0] ?? 0;
  const basicAvg   = avg(basicRates);
  const premAvg    = +(mktAvg - basicAvg).toFixed(2);
  const instCount  = new Set(products.map((p) => p.institutionName)).size;

  // 기관 유형별 평균 우대금리
  const byType: Record<string, number[]> = {};
  for (const p of products) {
    if (p.maxRate > 0) (byType[p.institutionType] ??= []).push(p.maxRate);
  }
  const typeData = Object.entries(byType)
    .map(([type, rates]) => ({ name: TYPE_LABELS[type] ?? type, avg: avg(rates), count: rates.length }))
    .sort((a, b) => b.avg - a.avg);

  // 금리 구간 분포 (최고 우대금리)
  const bandData = DEPOSIT_BANDS.map((b) => ({
    label: b.label,
    count: products.filter((p) => p.maxRate >= b.min && p.maxRate < b.max).length,
  }));
  const maxBandCount = Math.max(...bandData.map((b) => b.count));

  // 상품 유형별 통계
  const byProductType: Record<string, { count: number; rates: number[] }> = {};
  for (const p of products) {
    const key = p.depositType;
    byProductType[key] ??= { count: 0, rates: [] };
    byProductType[key].count++;
    if (p.maxRate > 0) byProductType[key].rates.push(p.maxRate);
  }
  const productTypeData = Object.entries(byProductType).map(([type, d]) => ({
    name: DEPOSIT_TYPE_LABELS[type] ?? type,
    count: d.count,
    avg: avg(d.rates),
  }));

  return (
    <div className="space-y-8">
      {/* 섹션 헤더 */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-4">
        <p className="text-xs text-emerald-700 font-semibold uppercase tracking-wider mb-0.5">수신 (예금·적금)</p>
        <p className="text-sm text-emerald-900">
          정기예금·정기적금·자유적금 — <strong>최고 우대금리</strong> 기준 분석
        </p>
      </div>

      {/* 1. 핵심 지표 */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          핵심 시장 지표 <span className="font-normal text-gray-400">(최고 우대금리 기준)</span>
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {[
            { label: '조회 상품 수',       value: `${products.length}개` },
            { label: '참여 기관 수',       value: `${instCount}개` },
            { label: '시장 최고 우대금리', value: `${mktMaxRate}%`, note: '수신 우대금리 최댓값' },
            { label: '시장 최저 우대금리', value: `${mktMinRate}%`, note: '수신 우대금리 최솟값' },
            { label: '평균 기본금리',      value: `${basicAvg}%`,  note: '전체 평균' },
            { label: '평균 우대 프리미엄', value: `+${premAvg}%p`, note: '우대-기본 차이 평균' },
          ].map((item) => (
            <div key={item.label} className="bg-white border rounded-xl p-3">
              <div className="text-xs text-gray-400">{item.label}</div>
              <div className="text-xl font-bold text-gray-900 mt-0.5">{item.value}</div>
              {item.note && <div className="text-xs text-gray-400 mt-0.5">{item.note}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* 2. 금리 분위 */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          수신 금리 분위 <span className="font-normal text-gray-400">(최고 우대금리 기준)</span>
        </h3>
        <div className="bg-white border rounded-xl p-5">
          <div className="grid grid-cols-4 gap-4 mb-5">
            {[
              { label: 'P25 · 하위 25%', value: p25, color: 'text-blue-500',   sub: '저금리 상품 기준선' },
              { label: 'P50 · 중앙값',   value: p50, color: 'text-emerald-600',sub: '시장 중간금리' },
              { label: 'P75 · 상위 25%', value: p75, color: 'text-orange-500', sub: '고금리 상품 기준선' },
              { label: 'P90 · 상위 10%', value: p90, color: 'text-red-500',    sub: '초고금리 기준' },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <div className="text-xs text-gray-500 mb-1">{item.label}</div>
                <div className={`text-2xl font-bold ${item.color}`}>{item.value}%</div>
                <div className="text-xs text-gray-400 mt-0.5">{item.sub}</div>
              </div>
            ))}
          </div>
          {maxRates.length > 0 && (() => {
            const scale = (v: number) =>
              ((v - mktMinRate) / ((mktMaxRate - mktMinRate) || 1)) * 100;
            return (
              <>
                <div className="relative h-5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="absolute top-0 h-full bg-emerald-200"
                    style={{ left: `${scale(p25)}%`, width: `${scale(p75) - scale(p25)}%` }}
                  />
                  <div
                    className="absolute top-0 h-full w-0.5 bg-emerald-600"
                    style={{ left: `${scale(p50)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>최저 우대금리 {mktMinRate}%</span>
                  <span className="text-emerald-600">← P25~P75 중간 50% 구간 →</span>
                  <span>최고 우대금리 {mktMaxRate}%</span>
                </div>
              </>
            );
          })()}
        </div>
      </section>

      {/* 3. 기관 유형별 + 4. 상품 유형별 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">기관 유형별 평균 수신 우대금리</h3>
          <div className="bg-white border rounded-xl p-4">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={typeData} layout="vertical" margin={{ left: 20, right: 35 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={55} />
                <Tooltip formatter={(v) => [`${v}%`, '평균 수신 우대금리']} />
                <Bar dataKey="avg" radius={[0, 4, 4, 0]}>
                  {typeData.map((_, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-2 space-y-1">
              {typeData.map((d) => (
                <div key={d.name} className="flex justify-between text-xs text-gray-500">
                  <span>{d.name}</span>
                  <span>{d.avg}% · {d.count}개 상품</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            수신 금리 구간별 분포 <span className="font-normal text-gray-400">(최고 우대금리)</span>
          </h3>
          <div className="bg-white border rounded-xl p-4">
            <ResponsiveContainer width="100%" height={130}>
              <BarChart data={bandData} margin={{ left: 0, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v}개`, '상품 수']} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {bandData.map((d, i) => (
                    <Cell key={i} fill={d.count === maxBandCount ? '#10b981' : '#a7f3d0'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            {/* 상품 유형별 */}
            <div className="mt-3 border-t pt-3 space-y-1">
              <div className="text-xs text-gray-500 font-medium mb-2">상품 유형별 구성</div>
              {productTypeData.map((d) => (
                <div key={d.name} className="flex justify-between text-xs text-gray-600">
                  <span>{d.name}</span>
                  <span>{d.count}개 · 평균 우대금리 {d.avg}%</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 5. 기관별 수신 금리 범위 */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">기관별 수신 금리 범위</h3>
        <div className="bg-white border rounded-xl p-4 overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead>
              <tr className="text-gray-500 border-b">
                <th className="text-left pb-2 pr-4">기관명</th>
                <th className="text-center pb-2 px-3">유형</th>
                <th className="text-center pb-2 px-3">수신 기본금리</th>
                <th className="text-center pb-2 px-3">수신 우대금리</th>
                <th className="text-center pb-2 px-3">우대 프리미엄</th>
                <th className="text-center pb-2 px-3">상품 수</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(
                products.reduce<Record<string, { type: string; basic: number[]; max: number[] }>>((acc, p) => {
                  acc[p.institutionName] ??= { type: p.institutionType, basic: [], max: [] };
                  if (p.minRate > 0) acc[p.institutionName].basic.push(p.minRate);
                  if (p.maxRate > 0) acc[p.institutionName].max.push(p.maxRate);
                  return acc;
                }, {})
              )
                .map(([name, d]) => ({
                  name,
                  type: TYPE_LABELS[d.type] ?? d.type,
                  basicRate: d.basic.length ? avg(d.basic) : 0,
                  maxRate:   d.max.length   ? Math.max(...d.max) : 0,
                  count: Math.max(d.basic.length, d.max.length),
                }))
                .sort((a, b) => b.maxRate - a.maxRate)
                .map((row) => (
                  <tr key={row.name} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="py-1.5 pr-4 font-medium text-gray-800">{row.name}</td>
                    <td className="py-1.5 px-3 text-center text-gray-500">{row.type}</td>
                    <td className="py-1.5 px-3 text-center text-gray-600">
                      {row.basicRate > 0 ? `${row.basicRate}%` : '-'}
                    </td>
                    <td className="py-1.5 px-3 text-center text-emerald-600 font-medium">
                      {row.maxRate > 0 ? `${row.maxRate}%` : '-'}
                    </td>
                    <td className="py-1.5 px-3 text-center text-orange-500">
                      {row.basicRate > 0 && row.maxRate > 0
                        ? `+${(row.maxRate - row.basicRate).toFixed(2)}%p`
                        : '-'}
                    </td>
                    <td className="py-1.5 px-3 text-center text-gray-500">{row.count}개</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. 포지셔닝 제안 */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">수신 신상품 포지셔닝 제안</h3>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm mb-4">
            <div className="bg-white rounded-lg p-3 border border-emerald-100">
              <div className="text-xs text-blue-600 font-medium mb-1">저금리 상품 구간 (P25 이하)</div>
              <div className="text-2xl font-bold text-blue-700">{p25}% 이하</div>
              <div className="text-xs text-gray-500 mt-1">저비용 조달 유리 · 고객 유인력 낮음</div>
            </div>
            <div className="bg-white rounded-lg p-3 border-2 border-emerald-400 shadow-sm">
              <div className="text-xs text-emerald-700 font-semibold mb-1">권장 포지셔닝 (P50~P75)</div>
              <div className="text-2xl font-bold text-emerald-800">{p50}% ~ {p75}%</div>
              <div className="text-xs text-gray-500 mt-1">조달비용·수신 경쟁력 균형 최적 구간</div>
            </div>
            <div className="bg-white rounded-lg p-3 border border-emerald-100">
              <div className="text-xs text-orange-600 font-medium mb-1">고금리 특판 구간 (P75 초과)</div>
              <div className="text-2xl font-bold text-orange-600">{p75}% 초과</div>
              <div className="text-xs text-gray-500 mt-1">수신 집중 유도 · 조달비용 상승 주의</div>
            </div>
          </div>
          <div className="text-xs text-emerald-900 bg-emerald-100 rounded-lg px-3 py-2">
            시장 평균 수신 우대금리 <strong>{mktAvg}%</strong> 기준으로,
            P50~P75 구간(<strong>{p50}%~{p75}%</strong>)이 광주은행 수신 신상품 권장 포지셔닝입니다.
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 메인 페이지
// ─────────────────────────────────────────────────────────────

type AnalysisTab = 'loan' | 'deposit';

export default function AnalysisPage() {
  const [loans, setLoans] = useState<LoanProduct[]>([]);
  const [deposits, setDeposits] = useState<DepositProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<AnalysisTab>('loan');

  useEffect(() => {
    Promise.all([
      fetch('/api/loans').then((r) => r.json()),
      fetch('/api/deposits').then((r) => r.json()),
    ])
      .then(([l, d]) => {
        setLoans((l.data ?? []).filter((p: LoanProduct) => p.source !== 'manual'));
        setDeposits((d.data ?? []).filter((p: DepositProduct) => p.source !== 'manual'));
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const tabs: { key: AnalysisTab; label: string; sub: string; color: string; active: string }[] = [
    {
      key: 'loan',
      label: '여신 (대출)',
      sub: '최저금리 기준',
      color: 'text-blue-600',
      active: 'bg-blue-600 text-white',
    },
    {
      key: 'deposit',
      label: '수신 (예금·적금)',
      sub: '최고 우대금리 기준',
      color: 'text-emerald-600',
      active: 'bg-emerald-600 text-white',
    },
  ];

  return (
    <div className="flex min-h-screen">
      {/* ── 좌측 탭 ── */}
      <aside className="w-44 shrink-0 border-r bg-gray-50 p-3 pt-6 hidden md:block">
        <div className="text-xs text-gray-400 font-semibold uppercase tracking-wider px-2 mb-3">
          분석 구분
        </div>
        <div className="space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`w-full text-left px-3 py-3 rounded-lg transition-colors ${
                activeTab === tab.key
                  ? tab.active
                  : 'text-gray-600 hover:bg-gray-200'
              }`}
            >
              <div className="font-medium text-sm leading-tight">{tab.label}</div>
              <div className={`text-xs mt-0.5 ${activeTab === tab.key ? 'opacity-80' : 'text-gray-400'}`}>
                {tab.sub}
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* ── 본문 ── */}
      <div className="flex-1 overflow-auto">
        <div className="p-4 md:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">시장분석</h1>
            <p className="text-gray-500 mt-1 text-sm">신상품 개발을 위한 시장 금리 분위·분포·포지셔닝 분석</p>
          </div>

          {/* 모바일 탭 (상단) */}
          <div className="flex gap-1 mb-6 border-b md:hidden">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
                  activeTab === tab.key
                    ? `border-current ${tab.color}`
                    : 'border-transparent text-gray-500'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loading && (
            <div className="flex items-center gap-3 text-gray-500 py-16 justify-center">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              데이터 수집 중...
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm mb-4">
              {error}
            </div>
          )}

          {!loading && activeTab === 'loan' && (
            loans.length > 0
              ? <LoanAnalysis products={loans} />
              : <div className="text-center py-16 text-gray-400 text-sm">대출 상품 데이터가 없습니다.</div>
          )}

          {!loading && activeTab === 'deposit' && (
            deposits.length > 0
              ? <DepositAnalysis products={deposits} />
              : <div className="text-center py-16 text-gray-400 text-sm">
                  수신 상품 데이터가 없습니다. FSS API 키를 설정하세요.
                </div>
          )}
        </div>
      </div>
    </div>
  );
}
