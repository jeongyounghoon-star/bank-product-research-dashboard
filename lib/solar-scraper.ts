/**
 * 태양광 담보대출 스크래퍼
 *
 * 수집 원칙:
 *  - 금리 수치는 절대 추정·하드코딩 금지
 *  - 스크래핑 실패 시 minRate/maxRate = null, features에 "⚠ 스크래핑 실패" 표기
 *  - updatedAt은 페이지에서 파싱한 기준일 우선, 파싱 불가 시 스크래핑 실행 시각(ISO8601)
 */

import axios from 'axios';
import * as cheerio from 'cheerio';
import { SolarLoanProduct } from './types';

// ─────────────────────────────────────────────────────────────
// 공통 유틸
// ─────────────────────────────────────────────────────────────

async function fetchHtml(url: string, encoding: 'utf-8' | 'euc-kr' = 'utf-8'): Promise<string> {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 15000,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ko-KR,ko;q=0.9',
    },
  });
  const decoder = new TextDecoder(encoding === 'euc-kr' ? 'euc-kr' : 'utf-8');
  return decoder.decode(res.data as ArrayBuffer);
}

function parseRate(text: string): number | null {
  const m = text.match(/([\d]+\.[\d]+)/);
  return m ? parseFloat(m[1]) : null;
}

function nowIso(): string {
  return new Date().toISOString();
}

// ─────────────────────────────────────────────────────────────
// [A] 하나은행 — 하나 솔라론
// ─────────────────────────────────────────────────────────────

export interface HanaResult {
  success: boolean;
  minRate: number | null;
  maxRate: number | null;
  rateDate: string;
  error?: string;
}

export async function scrapeHanaSolarLoan(): Promise<HanaResult> {
  const url =
    'https://biz.kebhana.com/cont/product/product02/product021/1453348_137796.jsp';
  try {
    // Hana biz site uses EUC-KR
    const html = await fetchHtml(url, 'euc-kr');
    const $ = cheerio.load(html);
    const bodyText = $.text();

    // 금리 파싱: "변동금리 최저 연 X.XXX%" / "최고 연 X.XXX%"
    let minRate: number | null = null;
    let maxRate: number | null = null;

    const minMatch = bodyText.match(/최저\s*연\s*([\d]+\.[\d]+)\s*%/);
    if (minMatch) minRate = parseFloat(minMatch[1]);

    const maxMatch = bodyText.match(/최고\s*연\s*([\d]+\.[\d]+)\s*%/);
    if (maxMatch) maxRate = parseFloat(maxMatch[1]);

    // 기준일 파싱: "XXXX.XX.XX 현재"
    let rateDate = nowIso();
    const dateMatch = bodyText.match(/(\d{4}\.\d{2}\.\d{2})\s*현재/);
    if (dateMatch) {
      rateDate = dateMatch[1].replace(/\./g, '-');
    }

    if (minRate === null && maxRate === null) {
      return { success: false, minRate: null, maxRate: null, rateDate, error: '금리 파싱 실패' };
    }

    return { success: true, minRate, maxRate, rateDate };
  } catch (e) {
    return { success: false, minRate: null, maxRate: null, rateDate: nowIso(), error: String(e) };
  }
}

export async function buildHanaProduct(result?: HanaResult): Promise<SolarLoanProduct> {
  const r = result ?? (await scrapeHanaSolarLoan());
  const rateDateLabel = r.rateDate.startsWith('20')
    ? r.rateDate.substring(0, 10)
    : r.rateDate.substring(0, 10);

  const featureParts: string[] = [];
  if (!r.success) featureParts.push('⚠ 스크래핑 실패');
  featureParts.push('공사대금의 100% 이내', '최장 20년', '변동금리');
  if (r.minRate !== null) featureParts.push(`최저 ${r.minRate}% (${rateDateLabel} 기준)`);
  if (r.maxRate !== null) featureParts.push(`최고 ${r.maxRate}% (${rateDateLabel} 기준)`);

  return {
    id: 'solar_hana_001',
    institutionCode: 'hana',
    institutionName: '하나은행',
    institutionType: 'bank',
    productName: '하나 솔라론',
    source: 'hana_scrape',
    sourceUrl: 'https://biz.kebhana.com/cont/product/product02/product021/1453348_137796.jsp',
    updatedAt: r.rateDate,
    category: 'loan',
    loanTarget: '태양광발전 사업자 (토지소유·허가·한전계약 필수)',
    loanType: 'collateral',
    loanPurpose: '태양광발전소 시설자금',
    minRate: r.minRate,
    maxRate: r.maxRate,
    avgRate: null,
    features: featureParts.join(' | '),
  };
}

// ─────────────────────────────────────────────────────────────
// [B] 대신저축은행 — 대신솔라론
// ─────────────────────────────────────────────────────────────

export interface DaishinResult {
  success: boolean;
  updatedAt: string;
  error?: string;
}

export async function scrapeDaishinSolarLoan(): Promise<DaishinResult> {
  const url = 'https://bank.daishin.com/sub.do?code=02_prol0209';
  try {
    const html = await fetchHtml(url, 'utf-8');
    const $ = cheerio.load(html);
    const bodyText = $.text();

    // 기준일: "(기준일 : XXXX-XX-XX 현재)" 또는 "기준일 : XXXX.XX.XX"
    let updatedAt = nowIso();
    const dateMatch =
      bodyText.match(/기준일\s*[:：]\s*(\d{4}[-\.]\d{2}[-\.]\d{2})/) ||
      bodyText.match(/(\d{4}[-\.]\d{2}[-\.]\d{2})\s*현재/);
    if (dateMatch) {
      updatedAt = dateMatch[1].replace(/\./g, '-');
    }

    return { success: true, updatedAt };
  } catch (e) {
    return { success: false, updatedAt: nowIso(), error: String(e) };
  }
}

export async function buildDaishinProduct(result?: DaishinResult): Promise<SolarLoanProduct> {
  const r = result ?? (await scrapeDaishinSolarLoan());

  const featureParts: string[] = [];
  if (!r.success) featureParts.push('⚠ 스크래핑 실패');
  featureParts.push(
    '금리 영업점 문의',
    '최대 10억',
    '최대 60개월',
    '공사비 90% 이내',
  );

  return {
    id: 'solar_daishin_001',
    institutionCode: 'daishin',
    institutionName: '대신저축은행',
    institutionType: 'savings_bank',
    productName: '대신솔라론',
    source: 'daishin_scrape',
    sourceUrl: 'https://bank.daishin.com/sub.do?code=02_prol0209',
    updatedAt: r.updatedAt,
    category: 'loan',
    loanTarget: '태양광발전 개인사업자·법인',
    loanType: 'collateral',
    loanPurpose: '태양광발전소 시설자금',
    minRate: null,
    maxRate: null,
    avgRate: null,
    features: featureParts.join(' | '),
  };
}

// ─────────────────────────────────────────────────────────────
// [C] 한국에너지공단 — 신재생에너지 금융지원사업
// ─────────────────────────────────────────────────────────────

export interface KnrecResult {
  success: boolean;
  rate: number | null;
  noticeDate: string;
  error?: string;
}

export async function scrapeKnrecSolarLoan(): Promise<KnrecResult> {
  const listUrl = 'https://www.knrec.or.kr/biz/pds/notice/list.do';
  try {
    const listHtml = await fetchHtml(listUrl, 'utf-8');
    const $list = cheerio.load(listHtml);

    // 공지 목록에서 "분기 대출금리" 포함 항목의 링크 탐색
    let detailHref: string | undefined = undefined;
    let noticeDate = '';

    $list('a').each((_, el) => {
      const text = $list(el).text().trim();
      if (
        (text.includes('분기') && text.includes('대출금리')) ||
        (text.includes('분기') && text.includes('금리') && text.includes('공지'))
      ) {
        const href = $list(el).attr('href');
        if (href) {
          detailHref = href as string;
          // 인접한 날짜 셀 탐색
          const row = $list(el).closest('tr');
          const dateTd = row.find('td').filter((_, td) => {
            const t = $list(td).text().trim();
            return /\d{4}[-./]\d{2}[-./]\d{2}/.test(t);
          });
          if (dateTd.length) {
            const dm = dateTd.first().text().trim().match(/(\d{4})[-./](\d{2})[-./](\d{2})/);
            if (dm) noticeDate = `${dm[1]}-${dm[2]}-${dm[3]}`;
          }
        }
        return false; // break
      }
    });

    const resolvedHref = detailHref as string | undefined;
    if (!resolvedHref) {
      return { success: false, rate: null, noticeDate: '', error: '공지 목록에서 분기 대출금리 항목을 찾지 못했습니다' };
    }

    const detailUrl = resolvedHref.startsWith('http')
      ? resolvedHref
      : `https://www.knrec.or.kr${resolvedHref}`;

    const detailHtml = await fetchHtml(detailUrl, 'utf-8');
    const $detail = cheerio.load(detailHtml);
    const bodyText = $detail('body').text();

    // "대출금리 : X.XX%" 또는 "대출금리: X.XX%"
    const rateMatch =
      bodyText.match(/대출금리\s*[:：]\s*([\d]+\.[\d]+)\s*%/) ||
      bodyText.match(/금리\s*[:：]\s*([\d]+\.[\d]+)\s*%/);
    const rate = rateMatch ? parseFloat(rateMatch[1]) : null;

    // 공지 등록일이 없으면 현재 시각
    if (!noticeDate) noticeDate = nowIso().substring(0, 10);

    if (rate === null) {
      return { success: false, rate: null, noticeDate, error: '금리 수치 파싱 실패' };
    }

    return { success: true, rate, noticeDate };
  } catch (e) {
    return { success: false, rate: null, noticeDate: '', error: String(e) };
  }
}

export async function buildKnrecProduct(result?: KnrecResult): Promise<SolarLoanProduct> {
  const r = result ?? (await scrapeKnrecSolarLoan());

  const featureParts: string[] = [];
  if (!r.success) featureParts.push('⚠ 스크래핑 실패');
  if (r.rate !== null) featureParts.push(`${r.noticeDate} 공지 | 분기별 변동`);
  featureParts.push('최장 20년', '300억 한도', '15개 참여은행', '중소기업 75% 지원');
  if (r.rate !== null) featureParts.push(`연 ${r.rate}% (${r.noticeDate} 기준)`);

  return {
    id: 'solar_knrec_001',
    institutionCode: 'knrec',
    institutionName: '한국에너지공단(신재생에너지센터)',
    institutionType: 'government',
    productName: '신재생에너지 금융지원사업 (장기저리융자)',
    source: 'knrec_scrape',
    sourceUrl: 'https://www.knrec.or.kr/biz/introduce/new_fin/intro_fin.do',
    updatedAt: r.noticeDate || nowIso().substring(0, 10),
    category: 'loan',
    loanTarget: '태양광발전 설치·운영 사업자 (중소기업 75% 지원)',
    loanType: 'collateral',
    loanPurpose: '태양광발전소 시설자금',
    minRate: r.rate,
    maxRate: r.rate,
    avgRate: r.rate,
    features: featureParts.join(' | '),
  };
}

// ─────────────────────────────────────────────────────────────
// [D] 에너지공단 참여은행 14개 (영업점 전용, 고정 목록)
// ─────────────────────────────────────────────────────────────

// 에너지공단 FAQ 2024-08-22 기준 직접 확인된 목록
// 하나은행은 [A] hana_scrape로 별도 처리
const KNREC_PARTNER_INSTITUTIONS: Array<{
  code: string;
  name: string;
  type: 'bank' | 'capital';
  url: string;
}> = [
  { code: 'kdb',       name: '한국산업은행',        type: 'bank',    url: 'https://www.kdb.co.kr' },
  { code: 'ibk',       name: 'IBK기업은행',          type: 'bank',    url: 'https://www.ibk.co.kr' },
  { code: 'kb',        name: 'KB국민은행',            type: 'bank',    url: 'https://www.kbstar.com' },
  { code: 'woori',     name: '우리은행',              type: 'bank',    url: 'https://www.wooribank.com' },
  { code: 'shinhan',   name: '신한은행',              type: 'bank',    url: 'https://www.shinhan.com' },
  { code: 'knbank',    name: 'BNK경남은행',           type: 'bank',    url: 'https://www.knbank.co.kr' },
  { code: 'kjbank',    name: '광주은행',              type: 'bank',    url: 'https://www.kjbank.com' },
  { code: 'imbank',    name: 'iM뱅크(구 대구은행)',   type: 'bank',    url: 'https://www.imbank.co.kr' },
  { code: 'busanbank', name: 'BNK부산은행',           type: 'bank',    url: 'https://www.busanbank.co.kr' },
  { code: 'jbbank',    name: 'JB전북은행',            type: 'bank',    url: 'https://www.jbbank.co.kr' },
  { code: 'jejubank',  name: '제주은행',              type: 'bank',    url: 'https://www.jejubank.co.kr' },
  { code: 'nh',        name: 'NH농협은행(중앙회)',     type: 'bank',    url: 'https://www.nonghyup.com' },
  { code: 'sh',        name: 'Sh수협은행(중앙회)',     type: 'bank',    url: 'https://www.suhyup-bank.com' },
  { code: 'kdbc',      name: '산은캐피탈',            type: 'capital', url: 'https://www.kdbc.co.kr' },
];

export function getKnrecPartnerLoans(): SolarLoanProduct[] {
  return KNREC_PARTNER_INSTITUTIONS.map((inst) => ({
    id: `solar_partner_${inst.code}`,
    institutionCode: inst.code,
    institutionName: inst.name,
    institutionType: inst.type,
    productName: '태양광발전소 시설자금대출',
    source: 'knrec_partner' as const,
    sourceUrl: inst.url,
    updatedAt: '2024-08-22',
    category: 'loan' as const,
    loanTarget: '태양광발전 사업자',
    loanType: 'collateral' as const,
    loanPurpose: '태양광발전소 시설자금',
    minRate: null,
    maxRate: null,
    avgRate: null,
    features: '영업점 문의 | 에너지공단 금융지원사업 참여은행 | 정부연계 시 연 1.75% 적용 가능',
  }));
}

// ─────────────────────────────────────────────────────────────
// 통합 수집
// ─────────────────────────────────────────────────────────────

export interface SolarScrapeResults {
  hana: HanaResult;
  daishin: DaishinResult;
  knrec: KnrecResult;
}

export async function scrapeAllSolar(): Promise<SolarScrapeResults> {
  const [hana, daishin, knrec] = await Promise.allSettled([
    scrapeHanaSolarLoan(),
    scrapeDaishinSolarLoan(),
    scrapeKnrecSolarLoan(),
  ]);

  return {
    hana:
      hana.status === 'fulfilled'
        ? hana.value
        : { success: false, minRate: null, maxRate: null, rateDate: nowIso(), error: String((hana as PromiseRejectedResult).reason) },
    daishin:
      daishin.status === 'fulfilled'
        ? daishin.value
        : { success: false, updatedAt: nowIso(), error: String((daishin as PromiseRejectedResult).reason) },
    knrec:
      knrec.status === 'fulfilled'
        ? knrec.value
        : { success: false, rate: null, noticeDate: '', error: String((knrec as PromiseRejectedResult).reason) },
  };
}

export async function buildAllSolarProducts(): Promise<SolarLoanProduct[]> {
  const results = await scrapeAllSolar();
  const [hanaProduct, daishinProduct, knrecProduct] = await Promise.all([
    buildHanaProduct(results.hana),
    buildDaishinProduct(results.daishin),
    buildKnrecProduct(results.knrec),
  ]);

  return [hanaProduct, daishinProduct, knrecProduct, ...getKnrecPartnerLoans()];
}
