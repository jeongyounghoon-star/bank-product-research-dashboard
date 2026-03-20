/**
 * 여신금융협회 개인사업자대출 비교공시 스크래퍼
 * POST /portal/indvBizLoan/indvBizLoanSearch/ajax (CSRF 토큰 필요)
 */
import axios from 'axios';
import { LoanProduct } from './types';

const BASE_URL = 'https://gongsi.crefia.or.kr';
const PAGE_URL = `${BASE_URL}/portal/indvBizLoan/indvBizLoanSearch`;
const AJAX_URL = `${BASE_URL}/portal/indvBizLoan/indvBizLoanSearch/ajax`;

interface CrefiaItem {
  fnnComDesc?: string;
  mccompany?: string;
  goodsNm?: string;
  preMonAvgRate?: string | number;
  preMonMinRate?: number;
  preMonMaxRate?: number;
  loanPeriod?: string;
  joinTarget?: string;
  loanType?: string;
  repayMthd?: string;
  fundUsage?: string;
  loanLimit?: string;
  loanLimitDesc?: string;
  interestRateType?: string;
  goodsDesc?: string;
  companyUrl?: string;
  fnnComType?: string;
  cgpublish?: string;
  joinMthd?: string;
}

async function fetchCrefiaByType(loanTypeResult: 'S' | 'D', csrf: string, cookies: string): Promise<CrefiaItem[]> {
  const params = new URLSearchParams();
  params.append('_csrf', csrf);
  params.append('cgcMode', '35');
  // 가입대상: 전체
  ['0', '1', '2', '3', '4', '5', '6', '7', '8'].forEach((v) => params.append('chkVal04', v));
  // 가입방법: 전체
  ['0', '1', '2', '3', '4', '5', '9'].forEach((v) => params.append('chkVal05', v));
  // 자금용도: 전체
  ['1', '2', '3', '4'].forEach((v) => params.append('chkVal06', v));
  // 대출필요금액: 전체
  ['1', '2', '3', '4', '5', '6'].forEach((v) => params.append('chkVal07', v));
  // 담보여부: S=신용(3), D=담보/보증(1,2)
  if (loanTypeResult === 'S') {
    params.append('chkVal09', '3');
  } else {
    ['1', '2'].forEach((v) => params.append('chkVal09', v));
  }
  // 금리유형: 전체
  ['0', '1', '2', '3', '4'].forEach((v) => params.append('chkVal10', v));
  // 이용지역: 전체
  ['01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18'].forEach((v) => params.append('chkVal11', v));
  params.append('loanTypeResult', loanTypeResult);

  const r = await axios.post(AJAX_URL, params.toString(), {
    timeout: 20000,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Referer': PAGE_URL,
      'X-Requested-With': 'XMLHttpRequest',
      'Cookie': cookies,
      'Accept': 'application/json, */*; q=0.01',
      'Origin': BASE_URL,
    },
  });

  return r.data?.resultList ?? [];
}

export async function fetchCrefiaCapitalLoans(): Promise<LoanProduct[]> {
  try {
    // 1. 세션 쿠키 + CSRF 토큰 획득
    const pageRes = await axios.get(PAGE_URL, {
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    });
    const cookies = pageRes.headers['set-cookie']?.map((c: string) => c.split(';')[0]).join('; ') || '';
    const csrf = pageRes.data.match(/<input type="hidden" name="_csrf" value="([^"]+)"/)?.[1];

    if (!csrf) {
      console.warn('[Crefia] CSRF 토큰 추출 실패');
      return [];
    }

    // 2. 신용대출 + 담보/보증 대출 병렬 조회
    const [creditItems, collateralItems] = await Promise.all([
      fetchCrefiaByType('S', csrf, cookies).catch(() => [] as CrefiaItem[]),
      fetchCrefiaByType('D', csrf, cookies).catch(() => [] as CrefiaItem[]),
    ]);

    const allItems = [...creditItems, ...collateralItems];
    console.log(`[Crefia] 개인사업자대출 ${allItems.length}개 조회`);

    return allItems
      .filter((item) => item.cgpublish === 'Y') // 공시 중인 상품만
      .map((item, idx) => {
        const companyName = item.fnnComDesc || item.mccompany || '알 수 없음';
        const productName = item.goodsNm || '개인사업자대출';
        const minRate = Number(item.preMonMinRate ?? 0);
        const maxRate = Number(item.preMonMaxRate ?? 0);
        const avgRateRaw = Number(item.preMonAvgRate ?? 0);
        const avgRate = avgRateRaw > 0 ? avgRateRaw : undefined;

        const loanTypeRaw = item.loanType || '';
        const loanType =
          loanTypeRaw.includes('신용') ? 'credit' as const
          : loanTypeRaw.includes('보증') ? 'guarantee' as const
          : 'collateral' as const;

        return {
          id: `crefia_${idx}_${companyName.replace(/\s/g, '').slice(0, 10)}`,
          institutionCode: companyName,
          institutionName: companyName,
          institutionType: 'capital' as const,
          productName,
          source: 'crefia_scrape' as const,
          sourceUrl: item.companyUrl || PAGE_URL,
          updatedAt: new Date().toISOString(),
          category: 'loan' as const,
          loanTarget: item.joinTarget || '개인사업자',
          loanType,
          loanPurpose: item.fundUsage,
          minRate,
          maxRate,
          avgRate,
          loanLimit: item.loanLimitDesc || item.loanLimit,
          loanPeriod: item.loanPeriod,
          repaymentMethod: item.repayMthd,
          rateType: item.interestRateType,
          features: [item.goodsDesc, item.joinMthd].filter(Boolean).join(' | '),
        };
      })
      .filter((p) => p.maxRate > 0 || p.minRate > 0); // 금리 데이터 있는 것만
  } catch (err) {
    console.error('[Crefia 스크래퍼 오류]', err);
    return [];
  }
}
