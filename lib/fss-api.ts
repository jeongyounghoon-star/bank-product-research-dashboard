import axios from 'axios';
import { DepositProduct, DepositOption, DepositType, LoanProduct } from './types';

const FSS_BASE = 'https://finlife.fss.or.kr/finlifeapi';

export const FIN_GRP = {
  BANK: '020000',         // 시중·지방·특수은행
  SAVINGS_BANK: '030300', // 저축은행 (FSS FinLife 코드)
  CREDIT_CARD: '030200',  // 여신전문(카드·캐피탈)
  INSURANCE: '050000',    // 보험
};

function getApiKey() {
  const key = process.env.FSS_API_KEY;
  if (!key) throw new Error('FSS_API_KEY 환경변수가 설정되지 않았습니다.');
  return key;
}

// ────────────────────────────────────────────
// 수신상품 (예금 / 적금)
// ────────────────────────────────────────────

interface FssDepositItem {
  fin_co_no: string;
  kor_co_nm: string;
  fin_prdt_cd: string;
  fin_prdt_nm: string;
  join_way: string;
  join_member?: string;
  max_limit?: string;
  mtrt_int?: string;
  spcl_cnd?: string;
  etc_note?: string;
}
interface FssDepositOption {
  fin_co_no: string;
  fin_prdt_cd: string;
  save_trm: string;
  rsrv_type_nm?: string;
  intr_rate: number;
  intr_rate2: number;
}

function mapDepositType(endpoint: string): DepositType {
  return endpoint.includes('saving') ? 'installment_saving' : 'fixed_deposit';
}

function mapInstitutionType(topFinGrpNo: string) {
  if (topFinGrpNo === FIN_GRP.BANK) return 'bank' as const;
  if (topFinGrpNo === FIN_GRP.SAVINGS_BANK) return 'savings_bank' as const;
  if (topFinGrpNo === FIN_GRP.INSURANCE) return 'insurance' as const;
  return 'capital' as const;
}

/** FSS FinLife 단일 페이지 fetch */
async function fetchDepositPage(
  endpoint: string,
  topFinGrpNo: string,
  pageNo: number
): Promise<{ base: FssDepositItem[]; options: FssDepositOption[]; maxPage: number }> {
  const res = await axios.get(`${FSS_BASE}/${endpoint}.json`, {
    params: { auth: getApiKey(), topFinGrpNo, pageNo },
    timeout: 12000,
  });
  const result = res.data?.result;
  if (!result || result.err_cd !== '000') return { base: [], options: [], maxPage: 1 };
  return {
    base: result.baseList ?? [],
    options: result.optionList ?? [],
    maxPage: Number(result.max_page_no) || 1,
  };
}

/** 전 페이지 fetch (최대 10페이지) */
async function fetchDeposits(endpoint: string, topFinGrpNo: string): Promise<DepositProduct[]> {
  const first = await fetchDepositPage(endpoint, topFinGrpNo, 1);
  const pages = [first];

  if (first.maxPage > 1) {
    const extra = await Promise.all(
      Array.from({ length: Math.min(first.maxPage - 1, 9) }, (_, i) =>
        fetchDepositPage(endpoint, topFinGrpNo, i + 2).catch(() => ({ base: [], options: [], maxPage: 1 }))
      )
    );
    pages.push(...extra);
  }

  const baseList = pages.flatMap((p) => p.base);
  const optionList = pages.flatMap((p) => p.options);
  const instType = mapInstitutionType(topFinGrpNo);
  const depositType = mapDepositType(endpoint);

  return baseList
    .map((item): DepositProduct => {
      const opts = optionList.filter(
        (o) => o.fin_co_no === item.fin_co_no && o.fin_prdt_cd === item.fin_prdt_cd
      );
      const options: DepositOption[] = opts.map((o) => ({
        saveTime: Number(o.save_trm),
        rsrvType: o.rsrv_type_nm,
        basicRate: o.intr_rate ?? 0,
        maxRate: o.intr_rate2 ?? 0,
      }));
      const allBasic = options.map((o) => o.basicRate).filter((r) => r > 0);
      const allMax = options.map((o) => o.maxRate).filter((r) => r > 0);

      const detailUrl = `https://finlife.fss.or.kr/consumer/products/${endpoint.includes('saving') ? 'saving' : 'deposit'}ProductDetail.do?fin_co_no=${item.fin_co_no}&fin_prdt_cd=${encodeURIComponent(item.fin_prdt_cd)}&topFinGrpNo=${topFinGrpNo}&pageNo=1`;
      return {
        id: `fss_${topFinGrpNo}_${item.fin_co_no}_${item.fin_prdt_cd}`,
        institutionCode: item.fin_co_no,
        institutionName: item.kor_co_nm,
        institutionType: instType,
        productName: item.fin_prdt_nm,
        productCode: item.fin_prdt_cd,
        source: 'fss_api',
        sourceUrl: detailUrl,
        updatedAt: new Date().toISOString(),
        category: 'deposit',
        depositType,
        joinWay: item.join_way || '',
        joinTarget: item.join_member,
        joinLimit: item.max_limit,
        maturityInterest: item.mtrt_int,
        options,
        minRate: allBasic.length ? Math.min(...allBasic) : 0,
        maxRate: allMax.length ? Math.max(...allMax) : 0,
        features: item.spcl_cnd,
      };
    })
    .filter((p) => p.options.length > 0);
}

export async function fetchAllDeposits(): Promise<DepositProduct[]> {
  const tasks = [
    // 1금융권
    fetchDeposits('depositProductsSearch', FIN_GRP.BANK),
    fetchDeposits('savingProductsSearch', FIN_GRP.BANK),
    // 2금융권: 저축은행
    fetchDeposits('depositProductsSearch', FIN_GRP.SAVINGS_BANK),
    fetchDeposits('savingProductsSearch', FIN_GRP.SAVINGS_BANK),
  ];

  const results = await Promise.allSettled(tasks);
  return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

// ────────────────────────────────────────────
// 신용대출 (저축은행 · 카드사 - 개인사업자 신용대출 대용)
// ────────────────────────────────────────────

interface FssCreditLoanItem {
  fin_co_no: string;
  kor_co_nm: string;
  fin_prdt_cd: string;
  fin_prdt_nm: string;
  join_way?: string;
  loan_lmt?: string;
  cb_name?: string;
}
interface FssCreditLoanOption {
  fin_co_no: string;
  fin_prdt_cd: string;
  crdt_grad_1?: number;
  crdt_grad_4?: number;
  crdt_grad_5?: number;
  crdt_grad_6?: number;
  crdt_grad_10?: number;
  crdt_grad_avg?: number;
}

async function fetchCreditLoanPage(
  topFinGrpNo: string,
  pageNo: number
): Promise<{ base: FssCreditLoanItem[]; options: FssCreditLoanOption[]; maxPage: number }> {
  const res = await axios.get(`${FSS_BASE}/creditLoanProductsSearch.json`, {
    params: { auth: getApiKey(), topFinGrpNo, pageNo },
    timeout: 12000,
  });
  const result = res.data?.result;
  if (!result || result.err_cd !== '000') return { base: [], options: [], maxPage: 1 };
  return {
    base: result.baseList ?? [],
    options: result.optionList ?? [],
    maxPage: Number(result.max_page_no) || 1,
  };
}

async function fetchCreditLoans(topFinGrpNo: string): Promise<LoanProduct[]> {
  const first = await fetchCreditLoanPage(topFinGrpNo, 1);
  const pages = [first];
  if (first.maxPage > 1) {
    const extra = await Promise.all(
      Array.from({ length: Math.min(first.maxPage - 1, 9) }, (_, i) =>
        fetchCreditLoanPage(topFinGrpNo, i + 2).catch(() => ({ base: [], options: [], maxPage: 1 }))
      )
    );
    pages.push(...extra);
  }

  const baseList = pages.flatMap((p) => p.base);
  const optionList = pages.flatMap((p) => p.options);
  const instType = mapInstitutionType(topFinGrpNo);

  return baseList.map((item): LoanProduct => {
    const opts = optionList.filter(
      (o) => o.fin_co_no === item.fin_co_no && o.fin_prdt_cd === item.fin_prdt_cd
    );

    // 신용등급별 금리에서 최저/최고/평균 계산
    const allRates = opts.flatMap((o) =>
      [o.crdt_grad_1, o.crdt_grad_4, o.crdt_grad_5, o.crdt_grad_6, o.crdt_grad_10]
        .filter((r): r is number => r !== null && r !== undefined && r > 0)
    );
    const avgRates = opts.map((o) => o.crdt_grad_avg).filter((r): r is number => r !== null && r !== undefined && r > 0);

    return {
      id: `fss_credit_${topFinGrpNo}_${item.fin_co_no}_${item.fin_prdt_cd}`,
      institutionCode: item.fin_co_no,
      institutionName: item.kor_co_nm,
      institutionType: instType,
      productName: item.fin_prdt_nm,
      source: 'fss_api',
      updatedAt: new Date().toISOString(),
      category: 'loan',
      loanTarget: '개인사업자/개인',
      loanType: 'credit',
      loanPurpose: '생활자금/사업자금',
      minRate: allRates.length ? Math.min(...allRates) : 0,
      maxRate: allRates.length ? Math.max(...allRates) : 0,
      avgRate: avgRates.length ? +(avgRates.reduce((a, b) => a + b, 0) / avgRates.length).toFixed(2) : undefined,
      loanLimit: item.loan_lmt,
      features: item.join_way ? `가입방법: ${item.join_way}` : undefined,
    };
  }).filter((p) => p.minRate > 0 || p.maxRate > 0);
}

export async function fetchAllCreditLoans(): Promise<LoanProduct[]> {
  const results = await Promise.allSettled([
    fetchCreditLoans(FIN_GRP.SAVINGS_BANK), // 저축은행 신용대출
    fetchCreditLoans(FIN_GRP.CREDIT_CARD),  // 카드사 신용대출
  ]);
  return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}
