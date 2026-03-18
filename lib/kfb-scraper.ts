/**
 * 은행연합회 소비자포털 소상공인/개인사업자 대출금리 공시 스크래퍼
 * POST /compare/loan_snmindustry_search_result.php
 *
 * 파라미터:
 *  - opt_0: 0=중소기업, 1=개인사업자
 *  - opt_1: 1=보증서담보, 2=물적담보, 3=신용대출, 5=신용한도대출
 *  - detail: 0=대출금리, 1=상세(기준+가산+가감)
 *  - str: 은행명 | 구분 목록 (체크박스 value 를 | 로 연결)
 */
import axios from 'axios';
import * as cheerio from 'cheerio';
import { LoanProduct } from './types';

const BASE_URL = 'https://portal.kfb.or.kr';
const PAGE_URL = `${BASE_URL}/compare/loan_snmindustry.php`;
const RESULT_URL = `${BASE_URL}/compare/loan_snmindustry_search_result.php`;

const LOAN_TYPES: Record<string, string> = {
  '1': '보증서담보대출',
  '2': '물적담보대출',
  '3': '신용대출',
  '5': '신용한도대출',
};

/** 최신 공시 연월 자동 탐색 (현재월 → 최대 3개월 소급) */
async function getLatestYearMonth(str: string, sessionCookie: string): Promise<{ year: string; month: string } | null> {
  const now = new Date();
  for (let i = 0; i < 4; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = String(d.getFullYear());
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const params = new URLSearchParams({ year, month, opt_0: '1', opt_1: '3', detail: '0', str });
    const r = await axios.post(RESULT_URL, params.toString(), {
      timeout: 12000,
      responseType: 'arraybuffer',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': PAGE_URL,
        Cookie: sessionCookie,
      },
    });
    const { decode } = await import('iconv-lite');
    const html = decode(Buffer.from(r.data), 'EUC-KR');
    if (!html.includes('검색된 결과가 없습니다') && html.includes('<tr>')) {
      return { year, month };
    }
  }
  return null;
}

async function scrapeLoanType(
  year: string,
  month: string,
  opt0: string,
  opt1: string,
  str: string,
  sessionCookie: string
): Promise<{ institutionName: string; loanTypeName: string; minRate: number; maxRate: number; avgRate?: number }[]> {
  const { decode } = await import('iconv-lite');
  const params = new URLSearchParams({ year, month, opt_0: opt0, opt_1: opt1, detail: '0', str });
  const r = await axios.post(RESULT_URL, params.toString(), {
    timeout: 12000,
    responseType: 'arraybuffer',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Referer': PAGE_URL,
      Cookie: sessionCookie,
    },
  });
  const html = decode(Buffer.from(r.data), 'EUC-KR');
  if (html.includes('검색된 결과가 없습니다')) return [];

  const $ = cheerio.load(html);
  const results: { institutionName: string; loanTypeName: string; minRate: number; maxRate: number; avgRate?: number }[] = [];
  const loanTypeName = LOAN_TYPES[opt1] || '대출';

  $('table.resultList_ty02 tbody tr, table tbody tr').each((_, tr) => {
    const tds = $(tr).find('td');
    if (tds.length < 4) return;

    const institutionRaw = $(tds[0]).text().replace(/\s+/g, ' ').trim();
    if (!institutionRaw || institutionRaw.includes('검색된')) return;

    // 은행명 정제 (공시정보 링크 등 제거)
    const institutionName = institutionRaw.split('\n')[0].trim().replace(/\s{2,}/g, ' ');

    // 금리 셀들에서 숫자 추출
    const rates: number[] = [];
    tds.each((i, td) => {
      if (i === 0 || i === 1) return; // 은행명, 구분 스킵
      const text = $(td).text().trim();
      const num = parseFloat(text);
      if (!isNaN(num) && num > 0 && num < 100) rates.push(num);
    });

    if (rates.length === 0) return;

    const avgRate = rates[rates.length - 1]; // 마지막 컬럼이 평균
    const dataRates = rates.slice(0, -1);
    const minRate = dataRates.length ? Math.min(...dataRates) : avgRate;
    const maxRate = dataRates.length ? Math.max(...dataRates) : avgRate;

    results.push({ institutionName, loanTypeName, minRate, maxRate, avgRate });
  });

  return results;
}

export async function fetchKfbBusinessLoans(): Promise<LoanProduct[]> {
  try {
    const { decode } = await import('iconv-lite');

    // 1. 세션 + 은행 목록 획득
    const pageRes = await axios.get(PAGE_URL, {
      timeout: 15000,
      responseType: 'arraybuffer',
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    });
    const pageHtml = decode(Buffer.from(pageRes.data), 'EUC-KR');
    const sessionCookie = pageRes.headers['set-cookie']?.map((c: string) => c.split(';')[0]).join('; ') || '';

    const bankValues = [...pageHtml.matchAll(/name="BankName"[^>]*value="([^"]*)"/g)].map((m) => m[1]);
    const str = bankValues.join('|');

    // 2. 최신 공시 연월 탐색
    const ym = await getLatestYearMonth(str, sessionCookie);
    if (!ym) {
      console.warn('[KFB] 공시 데이터 없음');
      return [];
    }
    const { year, month } = ym;
    console.log(`[KFB] 공시 기준: ${year}년 ${month}월`);

    // 3. 개인사업자 대출 유형별 스크래핑 (신용+물적담보+보증)
    const tasks = [
      scrapeLoanType(year, month, '1', '3', str, sessionCookie), // 개인사업자 신용대출
      scrapeLoanType(year, month, '1', '2', str, sessionCookie), // 개인사업자 물적담보
      scrapeLoanType(year, month, '1', '1', str, sessionCookie), // 개인사업자 보증서담보
    ];
    const settled = await Promise.allSettled(tasks);
    const rows = settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));

    return rows.map((row, idx) => ({
      id: `kfb_${year}${month}_${idx}_${row.institutionName.replace(/\s/g, '')}`,
      institutionCode: row.institutionName,
      institutionName: row.institutionName,
      institutionType: 'bank' as const,
      productName: `${row.institutionName} ${row.loanTypeName}`,
      source: 'kfb_scrape' as const,
      updatedAt: `${year}-${month}-01`,
      category: 'loan' as const,
      loanTarget: '개인사업자',
      loanType: row.loanTypeName.includes('신용') ? ('credit' as const) : row.loanTypeName.includes('보증') ? ('guarantee' as const) : ('collateral' as const),
      loanPurpose: '사업자금',
      minRate: row.minRate,
      maxRate: row.maxRate,
      avgRate: row.avgRate,
      features: `${row.loanTypeName} (${year}.${month} 공시)`,
    }));
  } catch (err) {
    console.error('[KFB 스크래퍼 오류]', err);
    return [];
  }
}
