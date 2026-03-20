/**
 * 통계청 KOSIS Open API 클라이언트
 * 인증키 발급: https://kosis.kr/openapi/ (무료, 회원가입 후 발급)
 */

const KOSIS_BASE = 'https://kosis.kr/openapi/Param/statisticsParameterData.do';

function getKey(): string | null {
  return process.env.KOSIS_API_KEY || null;
}

export interface KosisDataPoint {
  category: string;
  value: number;
  unit?: string;
}

export interface KosisTable {
  title: string;
  period: string;
  data: KosisDataPoint[];
  source: string;
  fetchedAt: string;
}

export interface KosisFetchError {
  error: true;
  requiresKey: boolean;
  message: string;
  source: string;
  keyUrl: string;
}

export type KosisResult = KosisTable | KosisFetchError;

interface KosisRow {
  TBL_ID?: string;
  ITM_ID?: string;
  ITM_NM?: string;
  C1?: string;
  C1_NM?: string;
  C2?: string;
  C2_NM?: string;
  PRD_SE?: string;
  PRD_DE?: string;
  DT?: string;
  UNIT_NM?: string;
  [key: string]: string | undefined;
}

interface FetchKosisParams {
  orgId: string;
  tblId: string;
  itmId: string;
  objL1?: string;
  objL2?: string;
  objL3?: string;
  prdSe?: 'Y' | 'M' | 'Q' | 'A';
  newEstPrdCnt?: number;
  startPrdDe?: string;
  endPrdDe?: string;
  cacheTag?: string;
}

async function fetchKosis(p: FetchKosisParams): Promise<KosisRow[]> {
  const key = getKey();
  if (!key) throw Object.assign(new Error('KOSIS_API_KEY 미등록'), { requiresKey: true });

  // itmId의 '+' 구분자는 반드시 %2B로 인코딩 (URLSearchParams 미사용 — apiKey의 '='가 %3D로 변환되는 것 방지)
  const itmIdEncoded = p.itmId.replace(/\+/g, '%2B');

  const parts = [
    'method=getList',
    `apiKey=${key}`,          // base64 키를 인코딩 없이 그대로 사용
    'format=json',
    'jsonVD=Y',
    `orgId=${p.orgId}`,
    `tblId=${p.tblId}`,
    `itmId=${itmIdEncoded}`,
    `objL1=${p.objL1 ?? 'ALL'}`,
    `objL2=${p.objL2 ?? '0'}`,
    `prdSe=${p.prdSe ?? 'Y'}`,
  ];
  if (p.objL3 != null) parts.push(`objL3=${p.objL3}`);
  if (p.newEstPrdCnt != null) parts.push(`newEstPrdCnt=${p.newEstPrdCnt}`);
  if (p.startPrdDe) parts.push(`startPrdDe=${p.startPrdDe}`);
  if (p.endPrdDe) parts.push(`endPrdDe=${p.endPrdDe}`);

  const urlBase = `${KOSIS_BASE}?${parts.join('&')}`;

  const res = await fetch(urlBase, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json, text/html, */*',
      'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
      'Referer': 'https://kosis.kr/',
    },
    next: {
      revalidate: 86400,
      tags: p.cacheTag ? [p.cacheTag, 'market-kosis', 'market-data'] : ['market-kosis', 'market-data'],
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) throw new Error(`KOSIS HTTP ${res.status}`);

  const json = await res.json();

  if (!Array.isArray(json)) {
    const errMsg = (json as { errMsg?: string; err?: string }).errMsg ?? (json as { err?: string }).err;
    throw new Error(errMsg ? `KOSIS 오류: ${errMsg}` : 'KOSIS 응답 형식 오류');
  }

  return json as KosisRow[];
}

// ────────────────────────────────────────────────────────────────
// 전국 업종별 사업체 수 — 전국사업체조사 (DT_1K52C01)
// C1=행정구역, C2=업종, C3=사업체유형
// 전국(C1=00) + 전체산업(C2=0) 제외한 대분류 업종별 집계
// ────────────────────────────────────────────────────────────────
export async function fetchBusinessByIndustry(): Promise<KosisResult> {
  try {
    // 전국(objL1=00) + 전체업종 포함(objL2=ALL) + 계(objL3=0)
    const rows = await fetchKosis({
      orgId: '101',
      tblId: 'DT_1K52C01',
      itmId: 'T1',
      objL1: '00',     // 전국
      objL2: 'ALL',    // 전체 업종
      objL3: '0',      // 계
      prdSe: 'A',
      newEstPrdCnt: 1,
      cacheTag: 'kosis-biz-industry',
    });

    if (!rows.length) throw new Error('데이터 없음');

    const period = rows[0]?.PRD_DE ?? '';

    // C2=0(전체산업) 제외하고 대분류(코드 1글자) 업종만 집계
    const data: KosisDataPoint[] = rows
      .filter((r) => r.C2 && r.C2 !== '0' && r.C2.length === 1 && r.DT && r.DT !== '-')
      .map((r) => ({
        category: r.C2_NM ?? r.C2 ?? '기타',
        value: parseFloat((r.DT ?? '0').replace(/,/g, '')),
        unit: r.UNIT_NM ?? '개소',
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 15);

    if (!data.length) throw new Error('데이터 없음');

    return { title: '전국 업종별 사업체 수', period, data, source: 'KOSIS 전국사업체조사 (DT_1K52C01)', fetchedAt: new Date().toISOString() };
  } catch (e: unknown) {
    const requiresKey = (e as { requiresKey?: boolean }).requiresKey === true;
    return { error: true, requiresKey, message: requiresKey ? 'KOSIS_API_KEY가 .env.local에 등록되지 않았습니다.' : String(e), source: 'KOSIS 전국사업체조사 (DT_1K52C01)', keyUrl: 'https://kosis.kr/openapi/' };
  }
}

// ────────────────────────────────────────────────────────────────
// 시도별 사업체 수 — 전국사업체조사 (DT_1K52C01)
// C1=행정구역(ALL), C2=전체산업(0), C3=계(0)
// ────────────────────────────────────────────────────────────────
export async function fetchBusinessByRegion(): Promise<KosisResult> {
  try {
    const rows = await fetchKosis({
      orgId: '101',
      tblId: 'DT_1K52C01',
      itmId: 'T1',
      objL1: 'ALL',  // 전체 시도
      objL2: '0',    // 전체산업
      objL3: '0',    // 계
      prdSe: 'A',
      newEstPrdCnt: 1,
      cacheTag: 'kosis-biz-region',
    });

    if (!rows.length) throw new Error('데이터 없음');

    const period = rows[0]?.PRD_DE ?? '';

    // C1_NM = 시도명, 전국(C1=00) 제외
    const data: KosisDataPoint[] = rows
      .filter((r) => r.C1 && r.C1 !== '00' && r.DT && r.DT !== '-')
      .map((r) => ({
        category: r.C1_NM ?? r.C1 ?? '기타',
        value: parseFloat((r.DT ?? '0').replace(/,/g, '')),
        unit: r.UNIT_NM ?? '개소',
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);

    if (!data.length) throw new Error('데이터 없음');

    return { title: '시도별 사업체 수', period, data, source: 'KOSIS 전국사업체조사 (DT_1K52C01)', fetchedAt: new Date().toISOString() };
  } catch (e: unknown) {
    const requiresKey = (e as { requiresKey?: boolean }).requiresKey === true;
    return { error: true, requiresKey, message: requiresKey ? 'KOSIS_API_KEY가 .env.local에 등록되지 않았습니다.' : String(e), source: 'KOSIS 전국사업체조사 시도별 (DT_1K52C01)', keyUrl: 'https://kosis.kr/openapi/' };
  }
}

// ────────────────────────────────────────────────────────────────
// 시도별 인구이동 — 국내이동통계 (DT_1B26001_A02)
// 연령대별 인구 대신 광주·전남 지역 인구유입/유출 현황
// ────────────────────────────────────────────────────────────────
export async function fetchPopulationByAge(): Promise<KosisResult> {
  try {
    // DT_1B26001_A02: 시군구/성별 이동자수 — 전국 시도(objL1=ALL), 총계(objL2=0)
    // itmId: T10=전입, T20=전출
    const rows = await fetchKosis({
      orgId: '101',
      tblId: 'DT_1B26001_A02',
      itmId: 'T10%2BT20',   // T10+T20 (이미 %2B 처리, fetchKosis 내부에서 replace는 건너뜀)
      objL1: 'ALL',
      objL2: '0',
      prdSe: 'M',
      newEstPrdCnt: 6,
      cacheTag: 'kosis-population-migration',
    });

    if (!rows.length) throw new Error('데이터 없음');

    const period = rows[0]?.PRD_DE ?? '';

    // 최근 월 기준으로 시도별 전입+전출 합산
    const latestPrd = rows.reduce((a, r) => (r.PRD_DE ?? '') > a ? (r.PRD_DE ?? '') : a, '');
    const latestRows = rows.filter((r) => r.PRD_DE === latestPrd);

    const agg: Record<string, number> = {};
    for (const r of latestRows) {
      const region = r.C1_NM ?? '';
      if (!region || region === '전국') continue;
      const val = parseFloat((r.DT ?? '0').replace(/,/g, ''));
      if (!isNaN(val) && val > 0) {
        agg[region] = (agg[region] ?? 0) + val;
      }
    }

    const data: KosisDataPoint[] = Object.entries(agg)
      .map(([category, value]) => ({ category, value, unit: '명' }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);

    if (!data.length) throw new Error('데이터 없음');

    return { title: `시도별 인구이동 현황 (${latestPrd.slice(0,4)}.${latestPrd.slice(4)})`, period: latestPrd, data, source: 'KOSIS 국내이동통계 (DT_1B26001_A02)', fetchedAt: new Date().toISOString() };
  } catch (e: unknown) {
    const requiresKey = (e as { requiresKey?: boolean }).requiresKey === true;
    return { error: true, requiresKey, message: requiresKey ? 'KOSIS_API_KEY가 .env.local에 등록되지 않았습니다.' : String(e), source: 'KOSIS 국내이동통계 (DT_1B26001_A02)', keyUrl: 'https://kosis.kr/openapi/' };
  }
}
