'use client';
import { useEffect, useState, useCallback } from 'react';
import {
  LineChart, Line, AreaChart, Area,
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Cell, ScatterChart, Scatter,
  ReferenceLine, Legend,
} from 'recharts';
import { LoanProduct, DepositProduct } from '@/lib/types';

// ─────────────────────────────────────────────────────────────
// 공통 타입
// ─────────────────────────────────────────────────────────────

interface DataPoint { time: string; value: number }
interface Series {
  label: string; unit: string; points: DataPoint[];
  latestValue: number | null; latestTime: string;
  source: string; fetchedAt: string;
}
interface SeriesError { error: true; message: string; source: string }
type SeriesResult = Series | SeriesError;

interface KosisItem { category: string; value: number; unit?: string }
interface KosisTable {
  title: string; period: string; data: KosisItem[];
  source: string; fetchedAt: string;
}
interface KosisError { error: true; requiresKey: boolean; message: string; source: string; keyUrl: string }
type KosisResult = KosisTable | KosisError;

// ─────────────────────────────────────────────────────────────
// 공통 UI 헬퍼
// ─────────────────────────────────────────────────────────────

const BAR_COLORS = ['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#f43f5e', '#a78bfa', '#34d399'];

function timeLabel(t: string): string {
  if (t.length === 6) return `${t.slice(0, 4)}.${t.slice(4)}`;
  if (t.length === 8) return `${t.slice(0, 4)}.${t.slice(4, 6)}.${t.slice(6)}`;
  return t;
}

function SectionSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-6 bg-gray-200 rounded w-48" />
      <div className="grid grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-gray-200 rounded-xl" />)}
      </div>
      <div className="h-56 bg-gray-200 rounded-xl" />
      <div className="h-56 bg-gray-200 rounded-xl" />
    </div>
  );
}

function ApiKeyNotice({ source, keyUrl, message }: { source: string; keyUrl?: string; message?: string }) {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-sm">
      <p className="font-medium text-amber-900 mb-1">데이터를 불러오지 못했습니다</p>
      <p className="text-xs text-amber-700 mb-2">
        출처: <span className="font-mono">{source}</span>
      </p>
      {message && <p className="text-xs text-amber-800 mb-2">{message}</p>}
      {keyUrl && (
        <p className="text-xs text-amber-800">
          API 키를 <code className="bg-amber-100 px-1 rounded">.env.local</code>에 등록하면 실시간 데이터를 확인할 수 있습니다.
          {' → '}
          <a href={keyUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">{keyUrl}</a>
        </p>
      )}
    </div>
  );
}

function SeriesChart({
  result, color = '#6366f1', type = 'line', height = 220,
}: {
  result: SeriesResult;
  color?: string;
  type?: 'line' | 'area';
  height?: number;
}) {
  if ('error' in result) {
    return <ApiKeyNotice source={result.source} message={result.message} />;
  }
  const data = result.points.map((p) => ({ time: timeLabel(p.time), value: p.value }));
  const Chart = type === 'area' ? AreaChart : LineChart;
  const DataComp = type === 'area' ? Area : Line;

  return (
    <div className="bg-white border rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-gray-600">{result.label}</span>
        {result.latestValue !== null && (
          <span className="text-sm font-bold text-gray-800">
            {result.latestValue}{result.unit} <span className="text-xs font-normal text-gray-400">({timeLabel(result.latestTime)})</span>
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <Chart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
          <YAxis
            tickFormatter={(v) => `${v}${result.unit}`}
            tick={{ fontSize: 10 }}
            width={45}
            domain={['auto', 'auto']}
          />
          <Tooltip
            formatter={(v) => [`${v}${result.unit}`, result.label]}
            labelFormatter={(l) => `기준: ${l}`}
          />
          {type === 'area' ? (
            <DataComp type="monotone" dataKey="value" stroke={color} fill={color} fillOpacity={0.15} dot={false} strokeWidth={2} />
          ) : (
            <DataComp type="monotone" dataKey="value" stroke={color} dot={false} strokeWidth={2} />
          )}
        </Chart>
      </ResponsiveContainer>
      <p className="text-xs text-gray-400 mt-1">출처: {result.source} | 기준일: {timeLabel(result.latestTime)}</p>
    </div>
  );
}

function KosisChart({ result, type = 'bar' }: { result: KosisResult; type?: 'bar' | 'horizontal' }) {
  if ('error' in result) {
    return (
      <ApiKeyNotice
        source={result.source}
        keyUrl={result.requiresKey ? result.keyUrl : undefined}
        message={result.message}
      />
    );
  }
  const maxVal = Math.max(...result.data.map((d) => d.value));

  return (
    <div className="bg-white border rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-gray-600">{result.title}</span>
        <span className="text-xs text-gray-400">{result.period}년 기준</span>
      </div>
      <ResponsiveContainer width="100%" height={200}>
        {type === 'horizontal' ? (
          <BarChart data={result.data} layout="vertical" margin={{ left: 30, right: 30 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tickFormatter={(v) => v >= 10000 ? `${(v / 10000).toFixed(0)}만` : String(v)} tick={{ fontSize: 10 }} />
            <YAxis type="category" dataKey="category" tick={{ fontSize: 10 }} width={50} />
            <Tooltip formatter={(v) => [`${Number(v).toLocaleString()}${result.data[0]?.unit ?? ''}`, result.title]} />
            <Bar dataKey="value" radius={[0, 4, 4, 0]}>
              {result.data.map((d, i) => (
                <Cell key={i} fill={d.value === maxVal ? BAR_COLORS[0] : '#c7d2fe'} />
              ))}
            </Bar>
          </BarChart>
        ) : (
          <BarChart data={result.data} margin={{ left: 0, right: 10 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="category" tick={{ fontSize: 10 }} />
            <YAxis tickFormatter={(v) => v >= 10000 ? `${(v / 10000).toFixed(0)}만` : String(v)} tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v) => [`${Number(v).toLocaleString()}${result.data[0]?.unit ?? ''}`, result.title]} />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {result.data.map((d, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
            </Bar>
          </BarChart>
        )}
      </ResponsiveContainer>
      <p className="text-xs text-gray-400 mt-1">출처: {result.source} | {result.period}년 기준</p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// KPI 카드
// ─────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className={`bg-white border rounded-xl p-4 ${warn ? 'border-amber-300' : ''}`}>
      <div className="text-xs text-gray-400 mb-1">{label}</div>
      <div className="text-xl font-bold text-gray-900">{value}</div>
      {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 섹션 1: 금리·거시 환경
// ─────────────────────────────────────────────────────────────

interface RatesData {
  baseRate: SeriesResult;
  cdRate: SeriesResult;
  loanRate: SeriesResult;
  depositRate: SeriesResult;
  householdLoan: SeriesResult;
  bizLoan: SeriesResult;
  cpi: SeriesResult;
}

function Section1Rates() {
  const [data, setData] = useState<RatesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/market/rates')
      .then((r) => r.json())
      .then((d) => setData(d.data))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionSkeleton />;
  if (error) return <ApiKeyNotice source="ECOS 한국은행" message={error} />;
  if (!data) return null;

  const baseLatest = !('error' in data.baseRate) ? data.baseRate.latestValue : null;
  const cdLatest   = !('error' in data.cdRate)   ? data.cdRate.latestValue   : null;
  const loanLatest = !('error' in data.loanRate)  ? data.loanRate.latestValue : null;

  // 가계·사업자 대출 최신 증감
  const getLatest = (s: SeriesResult): { val: number | null; prev: number | null } => {
    if ('error' in s) return { val: null, prev: null };
    const pts = s.points;
    return { val: pts.at(-1)?.value ?? null, prev: pts.at(-2)?.value ?? null };
  };
  const hl = getLatest(data.householdLoan);
  const hlChange = hl.val !== null && hl.prev !== null ? +(hl.val - hl.prev).toFixed(1) : null;

  // 스프레드 차트 데이터 생성
  let spreadData: Array<{ time: string; loan: number; deposit: number; spread: number }> = [];
  if (!('error' in data.loanRate) && !('error' in data.depositRate)) {
    const lMap = new Map(data.loanRate.points.map((p) => [p.time, p.value]));
    const dMap = new Map(data.depositRate.points.map((p) => [p.time, p.value]));
    const times = [...new Set([...lMap.keys(), ...dMap.keys()])].sort();
    spreadData = times
      .filter((t) => lMap.has(t) && dMap.has(t))
      .map((t) => ({
        time: timeLabel(t),
        loan: lMap.get(t)!,
        deposit: dMap.get(t)!,
        spread: +(lMap.get(t)! - dMap.get(t)!).toFixed(2),
      }));
  }

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4">
        <p className="text-xs text-blue-700 font-semibold uppercase tracking-wider mb-0.5">섹션 1</p>
        <p className="text-sm text-blue-900 font-medium">금리·거시 환경 — 상품 금리 설정의 기준선 파악</p>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="한국은행 기준금리" value={baseLatest !== null ? `${baseLatest}%` : '조회 중'} sub="ECOS 722Y001" />
        <KpiCard label="CD 91일물 금리" value={cdLatest !== null ? `${cdLatest}%` : 'API 키 필요'} sub="ECOS 817Y002" warn={cdLatest === null} />
        <KpiCard label="예금은행 평균 대출금리" value={loanLatest !== null ? `${loanLatest}%` : 'API 키 필요'} sub="신규취급액 기준" warn={loanLatest === null} />
        <KpiCard
          label="가계대출 전월 대비"
          value={hlChange !== null ? `${hlChange > 0 ? '+' : ''}${hlChange}조원` : 'API 키 필요'}
          sub="예금취급기관 기준"
          warn={hlChange === null}
        />
      </div>

      {/* 기준금리 추이 */}
      <SeriesChart result={data.baseRate} color="#6366f1" type="line" />

      {/* CD금리 추이 */}
      <SeriesChart result={data.cdRate} color="#3b82f6" type="line" />

      {/* 대출금리 vs 수신금리 스프레드 */}
      <div className="bg-white border rounded-xl p-4">
        <p className="text-xs font-medium text-gray-600 mb-2">예금은행 대출금리 vs 수신금리 스프레드</p>
        {spreadData.length > 0 ? (
          <>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={spreadData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} width={40} domain={['auto', 'auto']} />
                <Tooltip
                  formatter={(v, name) => [
                    `${v}%`,
                    name === 'loan' ? '대출금리' : name === 'deposit' ? '수신금리' : '스프레드',
                  ]}
                  labelFormatter={(l) => `기준: ${l}`}
                />
                <Legend formatter={(v) => v === 'loan' ? '대출금리' : v === 'deposit' ? '수신금리' : '스프레드'} />
                <Area type="monotone" dataKey="loan"    stroke="#ef4444" fill="#ef4444" fillOpacity={0.05} dot={false} strokeWidth={2} />
                <Area type="monotone" dataKey="deposit" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.05} dot={false} strokeWidth={2} />
                <Area type="monotone" dataKey="spread"  stroke="#10b981" fill="#10b981" fillOpacity={0.2}  dot={false} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
            <p className="text-xs text-gray-400 mt-1">출처: ECOS 121Y006(대출) / 121Y005(수신) | 신규취급액 기준</p>
          </>
        ) : (
          <ApiKeyNotice source="ECOS 121Y006, 121Y005" message="대출금리 또는 수신금리 데이터를 불러오지 못했습니다." />
        )}
      </div>

      {/* 가계 + 개인사업자 대출 잔액 추이 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SeriesChart result={data.householdLoan} color="#f59e0b" type="area" />
        <SeriesChart result={data.bizLoan}        color="#10b981" type="area" />
      </div>

      {/* CPI */}
      <SeriesChart result={data.cpi} color="#a78bfa" type="line" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 섹션 2: 개인사업자 고객 구조
// ─────────────────────────────────────────────────────────────

interface BizStatsData {
  byIndustry: KosisResult;
  byRegion: KosisResult;
  byAge: KosisResult;
}

function Section2Business() {
  const [data, setData] = useState<BizStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/market/business-stats')
      .then((r) => r.json())
      .then((d) => setData(d.data))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionSkeleton />;
  if (error) return <ApiKeyNotice source="KOSIS 통계청" message={error} />;
  if (!data) return null;

  // 광주·전남 지역 데이터 추출 (byRegion에서)
  const gwangjuJeonnam = !('error' in data.byRegion)
    ? data.byRegion.data.filter((d) => d.category === '광주' || d.category === '전남')
    : [];

  return (
    <div className="space-y-6">
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-4">
        <p className="text-xs text-emerald-700 font-semibold uppercase tracking-wider mb-0.5">섹션 2</p>
        <p className="text-sm text-emerald-900 font-medium">개인사업자 고객 구조 — 신상품 타겟 규모·분포 파악</p>
      </div>

      {'error' in data.byIndustry && data.byIndustry.requiresKey && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
          <p className="font-medium text-amber-900 text-sm mb-2">KOSIS API 키를 등록하면 이 섹션의 모든 데이터를 확인할 수 있습니다.</p>
          <p className="text-xs text-amber-700">
            발급처: <a href="https://kosis.kr/openapi/" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">https://kosis.kr/openapi/</a> (무료, 회원가입 후 발급)
          </p>
          <p className="text-xs text-amber-700 mt-1">
            발급 후 <code className="bg-amber-100 px-1 rounded">.env.local</code>에 <code className="bg-amber-100 px-1 rounded">KOSIS_API_KEY=발급키</code> 추가
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 업종별 사업체 수 */}
        <KosisChart result={data.byIndustry} type="bar" />

        {/* 시도별 사업체 수 */}
        <KosisChart result={data.byRegion} type="horizontal" />
      </div>

      {/* 광주·전남 강조 */}
      {gwangjuJeonnam.length > 0 && (
        <div className="bg-white border rounded-xl p-4">
          <p className="text-xs font-medium text-gray-600 mb-3">광주·전남 사업체 현황 (광주은행 핵심 영업권역)</p>
          <div className="grid grid-cols-2 gap-4">
            {gwangjuJeonnam.map((d) => (
              <div key={d.category} className="text-center bg-indigo-50 rounded-lg p-3">
                <div className="text-xs text-gray-500">{d.category} 사업체 수</div>
                <div className="text-2xl font-bold text-indigo-700 mt-1">{d.value.toLocaleString()}개소</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 연령별 인구 */}
      <KosisChart result={data.byAge} type="bar" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 섹션 3: 지역별 금융 현황
// ─────────────────────────────────────────────────────────────

interface RegionalData {
  branches: Array<{ region: string; bankCount: number; totalCount: number }>;
}

function Section3Regional() {
  const [data, setData] = useState<RegionalData | null>(null);
  const [apiError, setApiError] = useState<{ requiresKey: boolean; message: string; keyUrl: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/market/regional')
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setData(d.data);
        } else {
          setApiError({ requiresKey: d.requiresKey, message: d.message, keyUrl: d.keyUrl });
        }
      })
      .catch((e) => setApiError({ requiresKey: false, message: String(e), keyUrl: '' }))
      .finally(() => setLoading(false));
  }, []);

  const gwanjuRegions = ['광주', '전남', '전북'];

  if (loading) return <SectionSkeleton />;

  return (
    <div className="space-y-6">
      <div className="bg-violet-50 border border-violet-200 rounded-xl px-5 py-4">
        <p className="text-xs text-violet-700 font-semibold uppercase tracking-wider mb-0.5">섹션 3</p>
        <p className="text-sm text-violet-900 font-medium">지역별 금융 현황 — 광주은행 영업권역 경쟁 강도 파악</p>
      </div>

      {apiError && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
          <p className="font-medium text-amber-900 text-sm mb-2">
            {apiError.requiresKey ? '공공데이터포털 API 키를 등록하면 지역별 금융기관 점포 데이터를 확인할 수 있습니다.' : '데이터를 불러오지 못했습니다.'}
          </p>
          <p className="text-xs text-amber-700">{apiError.message}</p>
          {apiError.keyUrl && (
            <p className="text-xs text-amber-700 mt-1">
              발급처: <a href={apiError.keyUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">{apiError.keyUrl}</a>
              {' → 금융위원회_금융회사 지점 정보 API 신청'}
            </p>
          )}
          <p className="text-xs text-amber-700 mt-1">
            발급 후 <code className="bg-amber-100 px-1 rounded">.env.local</code>에 <code className="bg-amber-100 px-1 rounded">DATA_GO_KR_API_KEY=발급키</code> 추가
          </p>
        </div>
      )}

      {data && data.branches.length > 0 && (
        <>
          {/* 전국 시도별 점포 수 */}
          <div className="bg-white border rounded-xl p-4">
            <p className="text-xs font-medium text-gray-600 mb-3">시도별 금융기관 점포 수 (은행 포함)</p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.branches.slice(0, 17)} layout="vertical" margin={{ left: 30, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="region" tick={{ fontSize: 11 }} width={30} />
                <Tooltip formatter={(v) => [`${v}개`, '점포 수']} />
                <Bar dataKey="totalCount" name="전체" radius={[0, 4, 4, 0]}>
                  {data.branches.map((d, i) => (
                    <Cell
                      key={i}
                      fill={gwanjuRegions.includes(d.region) ? '#6366f1' : '#c7d2fe'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <p className="text-xs text-gray-400 mt-1">출처: 공공데이터포털 금융위원회_금융회사 지점 정보 | 보라색: 광주·전남·전북 (핵심 영업권역)</p>
          </div>

          {/* 광주·전남 상세 KPI */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {data.branches
              .filter((b) => gwanjuRegions.includes(b.region))
              .flatMap((b) => [
                { label: `${b.region} 전체 점포`, value: `${b.totalCount}개` },
                { label: `${b.region} 은행 점포`, value: `${b.bankCount}개` },
              ])
              .map((k) => <KpiCard key={k.label} label={k.label} value={k.value} />)}
          </div>

          {/* 광주·전남 점포 상세 테이블 */}
          <div className="bg-white border rounded-xl p-4 overflow-x-auto">
            <p className="text-xs font-medium text-gray-600 mb-3">광주·전남 지역 금융기관 점포 현황</p>
            <table className="min-w-full text-xs">
              <thead>
                <tr className="text-gray-500 border-b">
                  <th className="text-left pb-2 pr-4">지역</th>
                  <th className="text-center pb-2 px-3">전체 점포</th>
                  <th className="text-center pb-2 px-3">은행 점포</th>
                  <th className="text-center pb-2 px-3">비은행 점포</th>
                  <th className="text-center pb-2 px-3">은행 비중</th>
                </tr>
              </thead>
              <tbody>
                {data.branches
                  .filter((b) => gwanjuRegions.includes(b.region))
                  .map((b) => (
                    <tr key={b.region} className="border-b hover:bg-gray-50">
                      <td className="py-1.5 pr-4 font-medium">{b.region}</td>
                      <td className="py-1.5 px-3 text-center">{b.totalCount.toLocaleString()}</td>
                      <td className="py-1.5 px-3 text-center text-blue-600">{b.bankCount.toLocaleString()}</td>
                      <td className="py-1.5 px-3 text-center">{(b.totalCount - b.bankCount).toLocaleString()}</td>
                      <td className="py-1.5 px-3 text-center">{b.totalCount > 0 ? `${((b.bankCount / b.totalCount) * 100).toFixed(1)}%` : '-'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 섹션 4: 금융시장 경쟁 환경 (기존 데이터 활용)
// ─────────────────────────────────────────────────────────────

function pct(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  return sorted[Math.min(Math.floor(sorted.length * p), sorted.length - 1)];
}
function avg(arr: number[]) {
  return arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : 0;
}

function Section4Competition() {
  const [loans, setLoans] = useState<LoanProduct[]>([]);
  const [deposits, setDeposits] = useState<DepositProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/loans').then((r) => r.json()),
      fetch('/api/deposits').then((r) => r.json()),
    ])
      .then(([l, d]) => {
        setLoans((l.data ?? []).filter((p: LoanProduct) => p.source !== 'manual'));
        setDeposits((d.data ?? []).filter((p: DepositProduct) => p.source !== 'manual'));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionSkeleton />;

  // 대출 데이터 가공
  const loanMinRates = loans.map((p) => p.minRate).filter((r) => r > 0).sort((a, b) => a - b);
  const lp25 = pct(loanMinRates, 0.25);
  const lp50 = pct(loanMinRates, 0.5);
  const lp75 = pct(loanMinRates, 0.75);

  const LOAN_BANDS = [
    { label: '5% 미만', min: 0, max: 5 },
    { label: '5~7%', min: 5, max: 7 },
    { label: '7~9%', min: 7, max: 9 },
    { label: '9~11%', min: 9, max: 11 },
    { label: '11% 이상', min: 11, max: 9999 },
  ];
  const loanBandData = LOAN_BANDS.map((b) => ({
    label: b.label,
    count: loans.filter((p) => p.minRate >= b.min && p.minRate < b.max).length,
  }));

  // 기관 유형별 대출/수신 평균 금리
  const TYPE_LABELS: Record<string, string> = { bank: '은행', capital: '캐피탈', savings_bank: '저축은행', insurance: '보험' };
  const loanByType: Record<string, number[]> = {};
  for (const p of loans) if (p.minRate > 0) (loanByType[p.institutionType] ??= []).push(p.minRate);
  const depositByType: Record<string, number[]> = {};
  for (const p of deposits) if (p.maxRate > 0) (depositByType[p.institutionType] ??= []).push(p.maxRate);

  const typeCompare = Object.keys({ ...loanByType, ...depositByType }).map((type) => ({
    name: TYPE_LABELS[type] ?? type,
    loan: avg(loanByType[type] ?? []),
    deposit: avg(depositByType[type] ?? []),
  })).filter((d) => d.loan > 0 || d.deposit > 0);

  // 산점도: 수신상품 기본금리 vs 우대금리
  const scatterData = deposits
    .filter((p) => p.minRate > 0 && p.maxRate > 0)
    .map((p) => ({
      x: p.minRate,
      y: p.maxRate,
      name: p.institutionName,
      type: TYPE_LABELS[p.institutionType] ?? p.institutionType,
    }));

  // 박스플롯 시뮬레이션 (BarChart로 표현)
  const boxPlotData = [
    { label: 'P25', value: lp25, fill: '#c7d2fe' },
    { label: '중앙값', value: lp50, fill: '#6366f1' },
    { label: 'P75', value: lp75, fill: '#c7d2fe' },
    { label: '평균', value: avg(loanMinRates), fill: '#10b981' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-orange-50 border border-orange-200 rounded-xl px-5 py-4">
        <p className="text-xs text-orange-700 font-semibold uppercase tracking-wider mb-0.5">섹션 4</p>
        <p className="text-sm text-orange-900 font-medium">금융시장 경쟁 환경 — 현재 상품 금리의 시장 포지셔닝 분석</p>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="여신 P50 (중앙값)" value={`${lp50}%`} sub="최저금리 기준" />
        <KpiCard label="여신 P75 (상위 25%)" value={`${lp75}%`} sub="최저금리 기준" />
        <KpiCard label="수신 P50 (중앙값)" value={`${pct(deposits.map((p) => p.maxRate).filter((r) => r > 0).sort((a, b) => a - b), 0.5)}%`} sub="우대금리 기준" />
        <KpiCard label="비교 대상 기관 수" value={`${new Set([...loans, ...deposits].map((p) => p.institutionName)).size}개`} sub="여신+수신 합산" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 여신 금리 분포 (박스플롯 표현) */}
        <div className="bg-white border rounded-xl p-4">
          <p className="text-xs font-medium text-gray-600 mb-3">여신 최저금리 분위 분포 (최저금리 기준)</p>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={boxPlotData} margin={{ left: 0, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} domain={[0, 'auto']} />
              <Tooltip formatter={(v) => [`${v}%`, '여신금리']} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {boxPlotData.map((d, i) => <Cell key={i} fill={d.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-gray-400 mt-1">출처: 은행연합회 + 여신금융협회 스크래핑 데이터</p>
        </div>

        {/* 여신 금리 구간 분포 */}
        <div className="bg-white border rounded-xl p-4">
          <p className="text-xs font-medium text-gray-600 mb-3">여신 금리 구간별 상품 분포 (최저금리 기준)</p>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={loanBandData} margin={{ left: 0, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v) => [`${v}개`, '상품 수']} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {loanBandData.map((d, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-gray-400 mt-1">출처: 은행연합회 + 여신금융협회 스크래핑 데이터</p>
        </div>
      </div>

      {/* 기관 유형별 여신/수신 금리 비교 */}
      <div className="bg-white border rounded-xl p-4">
        <p className="text-xs font-medium text-gray-600 mb-3">기관 유형별 여신(최저) vs 수신(우대) 평균금리 비교</p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={typeCompare} margin={{ left: 0, right: 10 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} domain={[0, 'auto']} />
            <Tooltip formatter={(v, name) => [`${v}%`, name === 'loan' ? '여신 평균 최저금리' : '수신 평균 우대금리']} />
            <Legend formatter={(v) => v === 'loan' ? '여신 최저금리' : '수신 우대금리'} />
            <Bar dataKey="loan"    name="loan"    fill="#ef4444" radius={[4, 4, 0, 0]} />
            <Bar dataKey="deposit" name="deposit" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <p className="text-xs text-gray-400 mt-1">출처: 은행연합회/여신금융협회(여신) + 금감원 FSS API(수신) | 수동 입력 제외</p>
      </div>

      {/* 수신 기본금리 vs 우대금리 산점도 */}
      {scatterData.length > 0 && (
        <div className="bg-white border rounded-xl p-4">
          <p className="text-xs font-medium text-gray-600 mb-3">수신 기본금리 vs 최고 우대금리 포지셔닝 맵</p>
          <ResponsiveContainer width="100%" height={260}>
            <ScatterChart margin={{ left: 10, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" dataKey="x" name="기본금리" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} label={{ value: '기본금리', position: 'insideBottom', offset: -4, fontSize: 10 }} />
              <YAxis type="number" dataKey="y" name="우대금리" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} label={{ value: '우대금리', angle: -90, position: 'insideLeft', fontSize: 10 }} />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ payload }) => {
                  if (!payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="bg-white border rounded-lg p-2 text-xs shadow">
                      <p className="font-medium">{d.name}</p>
                      <p>기본금리: {d.x}%</p>
                      <p>우대금리: {d.y}%</p>
                    </div>
                  );
                }}
              />
              <ReferenceLine x={avg(deposits.filter((p) => p.minRate > 0).map((p) => p.minRate))} stroke="#6b7280" strokeDasharray="4 4" label={{ value: '기본금리 평균', fontSize: 9 }} />
              <Scatter data={scatterData} fill="#6366f1" fillOpacity={0.6} />
            </ScatterChart>
          </ResponsiveContainer>
          <p className="text-xs text-gray-400 mt-1">출처: 금감원 FSS API | 각 점 = 수신상품 1개 | 수동 입력 제외</p>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 섹션 5: 데이터 현황판
// ─────────────────────────────────────────────────────────────

interface DataStatus {
  name: string;
  source: string;
  period: string;
  cycle: string;
  status: 'ok' | 'warn' | 'error' | 'pending';
  lastUpdated: string;
  note?: string;
}

function Section5DataStatus() {
  const [refreshing, setRefreshing] = useState(false);
  const [refreshResult, setRefreshResult] = useState<string | null>(null);
  const [apiStatus, setApiStatus] = useState<{
    ecos: 'loading' | 'ok' | 'warn' | 'error';
    kosis: 'loading' | 'ok' | 'warn' | 'error';
    dataGo: 'loading' | 'ok' | 'warn' | 'error';
    ecosFetchedAt: string;
    kosisFetchedAt: string;
    dataGoFetchedAt: string;
  }>({ ecos: 'loading', kosis: 'loading', dataGo: 'loading', ecosFetchedAt: '-', kosisFetchedAt: '-', dataGoFetchedAt: '-' });

  useEffect(() => {
    // ECOS 상태 확인
    fetch('/api/market/rates')
      .then((r) => r.json())
      .then((d) => {
        const hasData = d.data?.baseRate && !('error' in d.data.baseRate);
        setApiStatus((s) => ({ ...s, ecos: hasData ? 'ok' : 'warn', ecosFetchedAt: d.fetchedAt?.slice(0, 10) ?? '-' }));
      })
      .catch(() => setApiStatus((s) => ({ ...s, ecos: 'error' })));

    // KOSIS 상태 확인
    fetch('/api/market/business-stats')
      .then((r) => r.json())
      .then((d) => {
        const byIndustry = d.data?.byIndustry;
        const ok = byIndustry && !('error' in byIndustry);
        setApiStatus((s) => ({ ...s, kosis: ok ? 'ok' : 'warn', kosisFetchedAt: d.fetchedAt?.slice(0, 10) ?? '-' }));
      })
      .catch(() => setApiStatus((s) => ({ ...s, kosis: 'error' })));

    // 공공데이터포털 상태 확인
    fetch('/api/market/regional')
      .then((r) => r.json())
      .then((d) => {
        setApiStatus((s) => ({ ...s, dataGo: d.success ? 'ok' : 'warn', dataGoFetchedAt: d.fetchedAt?.slice(0, 10) ?? '-' }));
      })
      .catch(() => setApiStatus((s) => ({ ...s, dataGo: 'error' })));
  }, []);

  const today = new Date().toISOString().slice(0, 10);

  const rows: DataStatus[] = [
    { name: '한국은행 기준금리',     source: 'ECOS 722Y001',              period: '월별', cycle: '매 결정일',     status: apiStatus.ecos === 'loading' ? 'pending' : apiStatus.ecos, lastUpdated: apiStatus.ecosFetchedAt },
    { name: 'CD 91일물 금리',        source: 'ECOS 817Y002',              period: '월별', cycle: '매일',           status: apiStatus.ecos === 'loading' ? 'pending' : apiStatus.ecos, lastUpdated: apiStatus.ecosFetchedAt },
    { name: '예금은행 대출/수신금리', source: 'ECOS 121Y006/005',         period: '월별', cycle: '매월',           status: apiStatus.ecos === 'loading' ? 'pending' : apiStatus.ecos, lastUpdated: apiStatus.ecosFetchedAt },
    { name: '가계·사업자 대출 잔액',  source: 'ECOS 104Y014/016',         period: '월별', cycle: '매월',           status: apiStatus.ecos === 'loading' ? 'pending' : apiStatus.ecos, lastUpdated: apiStatus.ecosFetchedAt },
    { name: '업종별 사업체 현황',     source: 'KOSIS 전국사업체조사',      period: '연별', cycle: '매년',           status: apiStatus.kosis === 'loading' ? 'pending' : apiStatus.kosis, lastUpdated: apiStatus.kosisFetchedAt, note: apiStatus.kosis === 'ok' ? '' : 'KOSIS_API_KEY 필요' },
    { name: '지역별 금융기관 점포',   source: '공공데이터포털 금융위원회', period: '수시', cycle: '수시',           status: apiStatus.dataGo === 'loading' ? 'pending' : apiStatus.dataGo, lastUpdated: apiStatus.dataGoFetchedAt, note: apiStatus.dataGo === 'ok' ? '' : 'DATA_GO_KR_API_KEY 필요' },
    { name: '경쟁사 대출상품 금리',   source: '은행연합회/여신금융협회',   period: '월별', cycle: '페이지 변경 시', status: 'ok', lastUpdated: today },
    { name: '경쟁사 수신상품 금리',   source: '금감원 FSS FinLife API',    period: '월별', cycle: '자동 갱신',      status: 'ok', lastUpdated: today },
    { name: '태양광 대출 (하나은행)', source: '하나은행 공시 페이지',       period: '수시', cycle: '금리 변경 시',   status: 'ok', lastUpdated: today },
  ];

  const STATUS_ICON: Record<string, string> = { ok: '✅', warn: '🟡', error: '⚠', pending: '○' };
  const STATUS_COLOR: Record<string, string> = {
    ok: 'text-green-600', warn: 'text-yellow-600', error: 'text-red-600', pending: 'text-gray-400',
  };
  const STATUS_LABEL: Record<string, string> = { ok: '정상', warn: '주의', error: '오류', pending: '확인 중' };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshResult(null);
    try {
      const r = await fetch('/api/refresh-market');
      const d = await r.json();
      setRefreshResult(d.success ? `✅ ${d.refreshedAt?.slice(0, 19).replace('T', ' ')} 갱신 완료` : `⚠ 갱신 실패: ${d.error}`);
    } catch (e) {
      setRefreshResult(`⚠ 오류: ${String(e)}`);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const apiCards = [
    { name: 'ECOS (한국은행)', key: 'ECOS_API_KEY', st: apiStatus.ecos, note: 'sample 키로 기준금리 등 제한 조회 가능', url: 'https://ecos.bok.or.kr/api/' },
    { name: 'KOSIS (통계청)',  key: 'KOSIS_API_KEY', st: apiStatus.kosis, note: '미설정 시 섹션 2 데이터 없음',           url: 'https://kosis.kr/openapi/' },
    { name: '공공데이터포털',  key: 'DATA_GO_KR_API_KEY', st: apiStatus.dataGo, note: '미설정 시 섹션 3 데이터 없음',      url: 'https://data.go.kr' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-gray-50 border border-gray-200 rounded-xl px-5 py-4">
        <p className="text-xs text-gray-600 font-semibold uppercase tracking-wider mb-0.5">섹션 5</p>
        <p className="text-sm text-gray-800 font-medium">데이터 현황판 — 모든 데이터 출처·기준일·갱신 주기 확인</p>
      </div>

      {/* API 키 현황 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {apiCards.map((api) => {
          const ok = api.st === 'ok';
          const loading = api.st === 'loading';
          return (
            <div key={api.name} className={`border rounded-xl p-4 ${ok ? 'bg-green-50 border-green-200' : loading ? 'bg-gray-50 border-gray-200' : 'bg-amber-50 border-amber-200'}`}>
              <div className="flex items-center gap-2 mb-2">
                <span>{ok ? '✅' : loading ? '⏳' : '⚠'}</span>
                <span className="font-medium text-sm text-gray-800">{api.name}</span>
              </div>
              <p className="text-xs text-gray-500 font-mono mb-1">{api.key}</p>
              <p className="text-xs text-gray-600">{loading ? '확인 중...' : ok ? '연결 정상' : api.note}</p>
              {!ok && !loading && (
                <a href={api.url} target="_blank" rel="noopener noreferrer"
                  className="text-xs text-blue-600 underline mt-1 block">
                  {api.url} (무료 발급)
                </a>
              )}
            </div>
          );
        })}
      </div>

      {/* 데이터 테이블 */}
      <div className="bg-white border rounded-xl overflow-x-auto">
        <table className="min-w-full text-xs">
          <thead>
            <tr className="bg-gray-50 text-gray-500 border-b">
              <th className="text-left px-4 py-3 font-medium">데이터</th>
              <th className="text-left px-4 py-3 font-medium">출처</th>
              <th className="text-center px-3 py-3 font-medium">주기</th>
              <th className="text-center px-3 py-3 font-medium">갱신</th>
              <th className="text-center px-3 py-3 font-medium">상태</th>
              <th className="text-left px-4 py-3 font-medium">비고</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className="border-b last:border-0 hover:bg-gray-50">
                <td className="px-4 py-2.5 font-medium text-gray-800">{row.name}</td>
                <td className="px-4 py-2.5 text-gray-500 font-mono text-xs">{row.source}</td>
                <td className="px-3 py-2.5 text-center text-gray-600">{row.period}</td>
                <td className="px-3 py-2.5 text-center text-gray-500">{row.cycle}</td>
                <td className={`px-3 py-2.5 text-center font-medium ${STATUS_COLOR[row.status]}`}>
                  {STATUS_ICON[row.status]} {STATUS_LABEL[row.status]}
                </td>
                <td className="px-4 py-2.5 text-gray-400">{row.note || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 갱신 버튼 */}
      <div className="flex items-center gap-4">
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
        >
          {refreshing && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
          전체 데이터 갱신
        </button>
        {refreshResult && <span className="text-sm text-gray-700">{refreshResult}</span>}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 메인 페이지
// ─────────────────────────────────────────────────────────────

type Section = '1' | '2' | '3' | '4' | '5';

const SECTIONS: { key: Section; label: string; sub: string; icon: string }[] = [
  { key: '1', label: '금리·거시 환경',     sub: 'ECOS 한국은행',     icon: '📉' },
  { key: '2', label: '개인사업자 구조',    sub: 'KOSIS 통계청',      icon: '👥' },
  { key: '3', label: '지역별 금융 현황',   sub: '공공데이터포털',    icon: '🗺' },
  { key: '4', label: '금융시장 경쟁 환경', sub: '기존 스크래핑 데이터', icon: '⚔' },
  { key: '5', label: '데이터 현황판',      sub: '메타데이터',        icon: '🗂' },
];

export default function MarketPage() {
  const [active, setActive] = useState<Section>('1');

  return (
    <div className="flex min-h-screen">
      {/* ── 좌측 섹션 탭 ── */}
      <aside className="w-48 shrink-0 border-r bg-gray-50 p-3 pt-6 hidden md:block">
        <div className="text-xs text-gray-400 font-semibold uppercase tracking-wider px-2 mb-3">
          분석 섹션
        </div>
        <div className="space-y-1">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => setActive(s.key)}
              className={`w-full text-left px-3 py-3 rounded-lg transition-colors ${
                active === s.key
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:bg-gray-200'
              }`}
            >
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-base">{s.icon}</span>
                <span className="font-medium text-sm leading-tight">{s.label}</span>
              </div>
              <div className={`text-xs ml-7 ${active === s.key ? 'opacity-75' : 'text-gray-400'}`}>
                {s.sub}
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* ── 본문 ── */}
      <div className="flex-1 overflow-auto">
        <div className="p-4 md:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">시장환경 분석</h1>
            <p className="text-gray-500 mt-1 text-sm">
              금리·거시환경 / 개인사업자 구조 / 지역별 금융 현황 / 경쟁 환경 분석
            </p>
          </div>

          {/* 모바일 탭 */}
          <div className="flex gap-1 mb-6 border-b overflow-x-auto md:hidden">
            {SECTIONS.map((s) => (
              <button
                key={s.key}
                onClick={() => setActive(s.key)}
                className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
                  active === s.key
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500'
                }`}
              >
                {s.icon} {s.label}
              </button>
            ))}
          </div>

          {active === '1' && <Section1Rates />}
          {active === '2' && <Section2Business />}
          {active === '3' && <Section3Regional />}
          {active === '4' && <Section4Competition />}
          {active === '5' && <Section5DataStatus />}
        </div>
      </div>
    </div>
  );
}
