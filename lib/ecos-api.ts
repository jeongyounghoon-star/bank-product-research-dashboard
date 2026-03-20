/**
 * 한국은행 ECOS Open API 클라이언트
 * 인증키 발급: https://ecos.bok.or.kr/api/ (무료, 회원가입 후 발급)
 * sample 키는 일부 통계표만 조회 가능 (722Y001 기준금리 등)
 */

const ECOS_BASE = 'https://ecos.bok.or.kr/api/StatisticSearch';

function getKey(): string {
  return process.env.ECOS_API_KEY || 'sample';
}

export interface EcosDataPoint {
  time: string;   // YYYYMM 또는 YYYYMMDD
  value: number;
}

export interface EcosSeries {
  label: string;
  unit: string;
  points: EcosDataPoint[];
  latestValue: number | null;
  latestTime: string;
  source: string;
  fetchedAt: string;
}

export interface EcosFetchError {
  error: true;
  message: string;
  source: string;
}

export type EcosResult = EcosSeries | EcosFetchError;

interface EcosRow {
  TIME: string;
  DATA_VALUE: string;
  ITEM_NAME1: string;
  STAT_NAME: string;
  UNIT_NAME: string;
}

interface EcosApiResponse {
  StatisticSearch?: {
    list_total_count: string;
    row: EcosRow[];
  };
  RESULT?: {
    CODE: string;
    MESSAGE: string;
  };
}

async function fetchEcos(
  statCode: string,
  period: 'M' | 'D' | 'Q',
  startDate: string,
  endDate: string,
  itemCode: string,
  cacheTag?: string,
): Promise<EcosRow[]> {
  const key = getKey();
  const url = `${ECOS_BASE}/${key}/json/kr/1/1000/${statCode}/${period}/${startDate}/${endDate}/${itemCode}`;

  const res = await fetch(url, {
    next: { revalidate: 3600, tags: cacheTag ? [cacheTag, 'market-data'] : ['market-data'] },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) throw new Error(`ECOS HTTP ${res.status}`);

  const json: EcosApiResponse = await res.json();

  if (json.RESULT) {
    throw new Error(`ECOS ${json.RESULT.CODE}: ${json.RESULT.MESSAGE}`);
  }

  return json.StatisticSearch?.row ?? [];
}

function toSeries(rows: EcosRow[], label: string, source: string): EcosSeries {
  const points: EcosDataPoint[] = rows
    .filter((r) => r.DATA_VALUE && r.DATA_VALUE !== '-' && r.DATA_VALUE !== '')
    .map((r) => ({ time: r.TIME, value: parseFloat(r.DATA_VALUE) }))
    .filter((p) => !isNaN(p.value))
    .sort((a, b) => a.time.localeCompare(b.time));

  const latest = points[points.length - 1] ?? null;
  const unit = rows[0]?.UNIT_NAME ?? '%';

  return {
    label,
    unit,
    points,
    latestValue: latest?.value ?? null,
    latestTime: latest?.time ?? '',
    source,
    fetchedAt: new Date().toISOString(),
  };
}

// ────────────────────────────────────────────────────────────────
// 기준금리 (722Y001) — sample 키로도 조회 가능
// ────────────────────────────────────────────────────────────────
export async function fetchBaseRate(months = 24): Promise<EcosResult> {
  try {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - months);

    const fmt = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;

    const rows = await fetchEcos('722Y001', 'M', fmt(start), fmt(end), '0101000', 'ecos-base-rate');
    if (!rows.length) throw new Error('데이터 없음');

    return toSeries(rows, '한국은행 기준금리', 'ECOS 722Y001');
  } catch (e) {
    return { error: true, message: String(e), source: 'ECOS 722Y001 (기준금리)' };
  }
}

// ────────────────────────────────────────────────────────────────
// CD 91일물 금리 (817Y002)
// ────────────────────────────────────────────────────────────────
export async function fetchCDRate(months = 12): Promise<EcosResult> {
  try {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    const fmt = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;

    // 817Y002 CD/RP 금리. item code: 010200000 (CD 91일)
    const rows = await fetchEcos('817Y002', 'M', fmt(start), fmt(end), '010200000', 'ecos-cd-rate');
    if (!rows.length) throw new Error('데이터 없음 (sample 키는 조회 제한 있음)');

    return toSeries(rows, 'CD 91일물 금리', 'ECOS 817Y002');
  } catch (e) {
    return { error: true, message: String(e), source: 'ECOS 817Y002 (CD 91일물)' };
  }
}

// ────────────────────────────────────────────────────────────────
// 예금은행 대출금리 / 수신금리 (121Y006 / 121Y005) — 신규취급액 기준
// ────────────────────────────────────────────────────────────────
export async function fetchBankLoanRate(months = 24): Promise<EcosResult> {
  try {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    const fmt = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;

    // 121Y006: 예금은행 대출금리. item BEAB: 총계(중소기업)
    const rows = await fetchEcos('121Y006', 'M', fmt(start), fmt(end), 'BEAB', 'ecos-loan-rate');
    if (!rows.length) throw new Error('데이터 없음');

    return toSeries(rows, '예금은행 대출금리(신규취급액)', 'ECOS 121Y006');
  } catch (e) {
    return { error: true, message: String(e), source: 'ECOS 121Y006 (예금은행 대출금리)' };
  }
}

export async function fetchBankDepositRate(months = 24): Promise<EcosResult> {
  try {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    const fmt = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;

    // 121Y005: 예금은행 수신금리. item BDAB: 총계
    const rows = await fetchEcos('121Y005', 'M', fmt(start), fmt(end), 'BDAB', 'ecos-deposit-rate');
    if (!rows.length) throw new Error('데이터 없음');

    return toSeries(rows, '예금은행 수신금리(신규취급액)', 'ECOS 121Y005');
  } catch (e) {
    return { error: true, message: String(e), source: 'ECOS 121Y005 (예금은행 수신금리)' };
  }
}

// ────────────────────────────────────────────────────────────────
// 가계대출 잔액 (104Y014) / 개인사업자대출 잔액 (104Y016)
// ────────────────────────────────────────────────────────────────
export async function fetchHouseholdLoan(months = 36): Promise<EcosResult> {
  try {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    const fmt = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;

    // 104Y014: 예금취급기관 가계대출. item A: 전체 또는 BALA00
    const rows = await fetchEcos('104Y014', 'M', fmt(start), fmt(end), 'BALA00', 'ecos-household-loan');
    if (!rows.length) throw new Error('데이터 없음');

    return toSeries(rows, '예금취급기관 가계대출 잔액', 'ECOS 104Y014');
  } catch (e) {
    return { error: true, message: String(e), source: 'ECOS 104Y014 (가계대출 잔액)' };
  }
}

export async function fetchBizLoan(months = 36): Promise<EcosResult> {
  try {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    const fmt = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;

    // 104Y016: 예금취급기관 개인사업자대출. item BALA00: 잔액 합계
    const rows = await fetchEcos('104Y016', 'M', fmt(start), fmt(end), 'BALA00', 'ecos-biz-loan');
    if (!rows.length) throw new Error('데이터 없음');

    return toSeries(rows, '예금취급기관 개인사업자대출 잔액', 'ECOS 104Y016');
  } catch (e) {
    return { error: true, message: String(e), source: 'ECOS 104Y016 (개인사업자대출 잔액)' };
  }
}

// ────────────────────────────────────────────────────────────────
// CPI 소비자물가 (901Y009)
// ────────────────────────────────────────────────────────────────
export async function fetchCPI(months = 24): Promise<EcosResult> {
  try {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    const fmt = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;

    // 901Y009 소비자물가. item: 전국 총지수 0000000
    const rows = await fetchEcos('901Y009', 'M', fmt(start), fmt(end), '0000000', 'ecos-cpi');
    if (!rows.length) throw new Error('데이터 없음');

    return toSeries(rows, '소비자물가지수(CPI)', 'ECOS 901Y009');
  } catch (e) {
    return { error: true, message: String(e), source: 'ECOS 901Y009 (소비자물가)' };
  }
}
