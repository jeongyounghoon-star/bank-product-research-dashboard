// 금융기관 구분
export type InstitutionType = 'bank' | 'capital' | 'savings_bank' | 'insurance' | 'government';

export interface Institution {
  code: string;
  name: string;
  type: InstitutionType;
  isRegional: boolean; // 지방은행 여부
}

// 상품 공통
export interface BaseProduct {
  id: string;
  institutionCode: string;
  institutionName: string;
  institutionType: InstitutionType;
  productName: string;
  productCode?: string;
  source: 'fss_api' | 'kfb_scrape' | 'crefia_scrape' | 'manual' | 'hana_scrape' | 'daishin_scrape' | 'knrec_scrape' | 'knrec_partner';
  sourceUrl?: string;   // 상품 공시 원본 URL (하이퍼링크용)
  updatedAt: string;
}

// 수신 상품 (예금/적금)
export type DepositType = 'fixed_deposit' | 'installment_saving' | 'free_saving';

export interface DepositOption {
  saveTime: number; // 저축기간(월)
  rsrvType?: string; // 적립유형 (정액/자유)
  spclCnd?: string; // 우대조건
  basicRate: number; // 기본금리
  maxRate: number; // 최고금리
}

export interface DepositProduct extends BaseProduct {
  category: 'deposit';
  depositType: DepositType;
  joinWay: string; // 가입방법 (온라인/영업점/앱 등)
  joinTarget?: string; // 가입대상
  joinLimit?: string; // 가입한도
  maturityInterest?: string; // 만기이자지급방식
  options: DepositOption[];
  minRate: number; // 전체 최저 기본금리
  maxRate: number; // 전체 최고 우대금리
  features?: string; // 특이사항/특징
}

// 대출 상품 (개인사업자대출)
export type LoanType = 'collateral' | 'credit' | 'guarantee'; // 담보/신용/보증

export interface LoanProduct extends BaseProduct {
  category: 'loan';
  loanTarget: string; // 대출대상 (개인사업자, 소상공인 등)
  loanType: LoanType;
  loanPurpose?: string; // 자금용도
  minRate: number; // 최저금리
  maxRate: number; // 최고금리
  avgRate?: number; // 평균금리
  loanLimit?: string; // 대출한도
  loanPeriod?: string; // 대출기간
  repaymentMethod?: string; // 상환방식
  requirements?: string; // 자격요건
  features?: string; // 특이사항/특징
  rateType?: string; // 금리유형 (고정/변동)
  baseRate?: string; // 기준금리 (COFIX, CD 등)
}

export type Product = DepositProduct | LoanProduct;

// 태양광·신재생에너지 대출 상품
export type SolarSource = 'hana_scrape' | 'daishin_scrape' | 'knrec_scrape' | 'knrec_partner';

export interface SolarLoanProduct {
  id: string;
  institutionCode: string;
  institutionName: string;
  institutionType: InstitutionType;
  productName: string;
  source: SolarSource;
  sourceUrl: string;
  updatedAt: string;       // 데이터 기준일 (페이지에서 파싱하거나 스크래핑 시각)
  category: 'loan';
  loanTarget: string;
  loanType: LoanType;
  loanPurpose: string;
  minRate: number | null;
  maxRate: number | null;
  avgRate: number | null;
  features?: string;
}

export interface SolarSourceMeta {
  count: number;
  status: 'success' | 'failed' | 'manual';
  lastUpdated: string;
}

export interface SolarLoansResponse {
  success: boolean;
  data: SolarLoanProduct[];
  meta: {
    total: number;
    scrapedAt: string;
    sources: Record<string, SolarSourceMeta>;
  };
}

// 수동입력 상품
export interface ManualProduct extends BaseProduct {
  category: 'deposit' | 'loan';
  note?: string;
  // deposit fields
  depositType?: DepositType;
  joinWay?: string;
  joinTarget?: string;
  joinLimit?: string;
  options?: DepositOption[];
  // loan fields
  loanTarget?: string;
  loanType?: LoanType;
  loanPurpose?: string;
  repaymentMethod?: string;
  requirements?: string;
  // common rates
  minRate: number;
  maxRate: number;
  avgRate?: number;
  features?: string;
}

// 시장 분석용
export interface MarketStats {
  category: 'deposit' | 'loan';
  productType?: string;
  avgRate: number;
  minRate: number;
  maxRate: number;
  medianRate: number;
  q25Rate: number; // 하위 25%
  q75Rate: number; // 상위 25%
  productCount: number;
  institutionCount: number;
}

// 필터 옵션
export interface DepositFilter {
  institutionTypes?: InstitutionType[];
  depositTypes?: DepositType[];
  savingPeriod?: number;
  minRate?: number;
  joinWay?: string;
}

export interface LoanFilter {
  institutionTypes?: InstitutionType[];
  loanTypes?: LoanType[];
  maxRate?: number;
  minRate?: number;
  rateType?: string;
}
