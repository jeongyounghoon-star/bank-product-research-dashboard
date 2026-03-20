import { NextResponse } from 'next/server';

export const revalidate = 86400;

/**
 * 지역별 금융회사 현황
 * 출처: 금융위원회_금융회사기본정보 API (apis.data.go.kr)
 * 서비스: https://www.data.go.kr/data/15043232/openapi.do
 */

const BASE_URL = 'https://apis.data.go.kr/1160100/service/GetFnCoBasiInfoService/getFnCoOutl';

// 금융업권 분류 (한국표준산업분류 기준)
const SIC_SECTOR: Record<string, string> = {
  '641': '은행',
  '642': '비은행금융',
  '651': '보험',
  '652': '보험',
  '661': '금융투자',
  '662': '금융투자',
  '663': '금융투자',
  '649': '기타금융',
  '660': '금융투자',
};

function getSector(sicCd: string): string {
  if (!sicCd) return '기타';
  for (const [prefix, sector] of Object.entries(SIC_SECTOR)) {
    if (sicCd.startsWith(prefix)) return sector;
  }
  return '기타';
}

// 행정구역 전체명 → 표준 2글자 약칭 매핑
const REGION_MAP: Record<string, string> = {
  '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구',
  '인천광역시': '인천', '광주광역시': '광주', '대전광역시': '대전',
  '울산광역시': '울산', '세종특별자치시': '세종',
  '경기도': '경기', '강원도': '강원', '강원특별자치도': '강원',
  '충청북도': '충북', '충청남도': '충남',
  '전라북도': '전북', '전북특별자치도': '전북', '전라남도': '전남',
  '경상북도': '경북', '경상남도': '경남', '제주특별자치도': '제주',
};

// 주소에서 시도명 추출 ("서울특별시 강남구..." → "서울")
function extractRegion(addr: string): string {
  if (!addr) return '';
  const first = addr.split(' ')[0] ?? '';
  return REGION_MAP[first] ?? first.slice(0, 2);
}

interface FnCoItem {
  fncoAdr?: string;
  sicCd?: string;
  fncoNm?: string;
  fncoHmpgUrl?: string;
}

interface RegionInfo {
  region: string;
  bankCount: number;
  totalCount: number;
  sectors: Record<string, number>;
}

async function fetchFnCoData(): Promise<RegionInfo[]> {
  const key = process.env.DATA_GO_KR_API_KEY;
  if (!key) throw Object.assign(new Error('DATA_GO_KR_API_KEY 미등록'), { requiresKey: true });

  // 최신 기준일 (2024-12-31)로 전체 금융회사 목록 조회
  const totalRes = await fetch(
    `${BASE_URL}?serviceKey=${key}&pageNo=1&numOfRows=1&resultType=json&basDt=20241231`,
    { signal: AbortSignal.timeout(15000) }
  );
  if (!totalRes.ok) throw new Error(`HTTP ${totalRes.status}`);
  const totalJson = await totalRes.json();
  const total: number = totalJson?.response?.body?.totalCount ?? 0;
  if (total === 0) throw new Error('금융회사 데이터 없음');

  // 전체 데이터 한 번에 조회
  const res = await fetch(
    `${BASE_URL}?serviceKey=${key}&pageNo=1&numOfRows=${total}&resultType=json&basDt=20241231`,
    {
      next: { revalidate: 86400, tags: ['market-regional', 'market-data'] },
      signal: AbortSignal.timeout(30000),
    }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();

  if (json?.response?.header?.resultCode !== '00') {
    const msg = json?.response?.header?.resultMsg ?? '알 수 없는 오류';
    throw new Error(`API 오류: ${msg}`);
  }

  const items: FnCoItem[] = json?.response?.body?.items?.item ?? [];

  // 시도별 집계
  const regionMap: Record<string, { bank: number; total: number; sectors: Record<string, number> }> = {};

  for (const item of items) {
    const region = extractRegion(item.fncoAdr ?? '');
    if (!region) continue;

    regionMap[region] ??= { bank: 0, total: 0, sectors: {} };
    regionMap[region].total++;

    const sector = getSector(item.sicCd ?? '');
    regionMap[region].sectors[sector] = (regionMap[region].sectors[sector] ?? 0) + 1;

    if (sector === '은행') {
      regionMap[region].bank++;
    }
  }

  return Object.entries(regionMap)
    .map(([region, d]) => ({ region, bankCount: d.bank, totalCount: d.total, sectors: d.sectors }))
    .sort((a, b) => b.totalCount - a.totalCount);
}

export async function GET() {
  try {
    const branches = await fetchFnCoData();
    return NextResponse.json({
      success: true,
      fetchedAt: new Date().toISOString(),
      source: '금융위원회_금융회사기본정보 (data.go.kr)',
      baseDt: '20241231',
      data: { branches },
    });
  } catch (e: unknown) {
    const requiresKey = (e as { requiresKey?: boolean }).requiresKey === true;
    return NextResponse.json({
      success: false,
      requiresKey,
      message: requiresKey
        ? 'DATA_GO_KR_API_KEY를 .env.local에 등록하면 지역별 금융회사 데이터를 확인할 수 있습니다.'
        : String(e),
      keyUrl: 'https://www.data.go.kr/data/15043232/openapi.do',
      fetchedAt: new Date().toISOString(),
    });
  }
}
