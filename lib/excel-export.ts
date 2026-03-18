import * as XLSX from 'xlsx';
import { DepositProduct, LoanProduct } from './types';

const TYPE_LABEL: Record<string, string> = {
  bank: '은행', capital: '캐피탈', savings_bank: '저축은행', insurance: '보험',
};
const SOURCE_LABEL: Record<string, string> = {
  fss_api: 'FSS공식API', kfb_scrape: '은행연합회', crefia_scrape: '여신금융협회', manual: '수동입력',
};
const DEPOSIT_TYPE: Record<string, string> = {
  fixed_deposit: '정기예금', installment_saving: '정기적금', free_saving: '자유적금',
};
const LOAN_TYPE: Record<string, string> = {
  credit: '신용', collateral: '담보', guarantee: '보증',
};

export function exportDepositsToExcel(products: DepositProduct[], filename = '수신상품_시장조사') {
  const rows = products.map((p) => ({
    '금융기관': p.institutionName,
    '구분': TYPE_LABEL[p.institutionType] || p.institutionType,
    '상품명': p.productName,
    '상품종류': DEPOSIT_TYPE[p.depositType] || p.depositType,
    '가입방법': p.joinWay,
    '가입대상': p.joinTarget || '',
    '가입한도': p.joinLimit || '',
    '기본금리(최저)': p.minRate,
    '우대금리(최고)': p.maxRate,
    '특이사항/우대조건': p.features || '',
    '출처': SOURCE_LABEL[p.source] || p.source,
    '업데이트': p.updatedAt ? p.updatedAt.slice(0, 10) : '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);

  // 컬럼 너비 설정
  ws['!cols'] = [
    { wch: 18 }, { wch: 8 }, { wch: 30 }, { wch: 10 }, { wch: 20 },
    { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 50 },
    { wch: 12 }, { wch: 12 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '수신상품');

  // 금리별 정렬 시트 추가
  const sorted = [...products].sort((a, b) => b.maxRate - a.maxRate);
  const sortedRows = sorted.map((p, i) => ({
    '순위': i + 1,
    '금융기관': p.institutionName,
    '상품명': p.productName,
    '기본금리': p.minRate,
    '최고금리': p.maxRate,
    '특이사항': p.features || '',
  }));
  const ws2 = XLSX.utils.json_to_sheet(sortedRows);
  ws2['!cols'] = [{ wch: 6 }, { wch: 18 }, { wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 50 }];
  XLSX.utils.book_append_sheet(wb, ws2, '금리순위');

  XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportLoansToExcel(products: LoanProduct[], filename = '개인사업자대출_시장조사') {
  const rows = products.map((p) => ({
    '금융기관': p.institutionName,
    '구분': TYPE_LABEL[p.institutionType] || p.institutionType,
    '상품명': p.productName,
    '대출대상': p.loanTarget,
    '담보구분': LOAN_TYPE[p.loanType] || p.loanType,
    '자금용도': p.loanPurpose || '',
    '최저금리': p.minRate,
    '최고금리': p.maxRate,
    '평균금리': p.avgRate ?? '',
    '대출한도': p.loanLimit || '',
    '대출기간': p.loanPeriod || '',
    '상환방식': p.repaymentMethod || '',
    '금리유형': p.rateType || '',
    '특이사항/자격요건': p.features || '',
    '출처': SOURCE_LABEL[p.source] || p.source,
    '업데이트': p.updatedAt ? p.updatedAt.slice(0, 10) : '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 18 }, { wch: 8 }, { wch: 30 }, { wch: 15 }, { wch: 8 },
    { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 15 },
    { wch: 12 }, { wch: 15 }, { wch: 10 }, { wch: 50 }, { wch: 12 }, { wch: 12 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '개인사업자대출');

  // 금리순위 시트
  const sorted = [...products].filter(p => p.minRate > 0).sort((a, b) => b.minRate - a.minRate);
  const sortedRows = sorted.map((p, i) => ({
    '순위': i + 1,
    '금융기관': p.institutionName,
    '상품명': p.productName,
    '최저금리': p.minRate,
    '최고금리': p.maxRate,
    '평균금리': p.avgRate ?? '',
    '대출한도': p.loanLimit || '',
    '특이사항': p.features || '',
  }));
  const ws2 = XLSX.utils.json_to_sheet(sortedRows);
  ws2['!cols'] = [{ wch: 6 }, { wch: 18 }, { wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 15 }, { wch: 50 }];
  XLSX.utils.book_append_sheet(wb, ws2, '금리순위(최저기준)');

  XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
