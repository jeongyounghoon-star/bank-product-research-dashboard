'use client';
import { useState, useEffect } from 'react';
import { DepositProduct, LoanProduct } from '@/lib/types';
import { exportDepositsToExcel, exportLoansToExcel } from '@/lib/excel-export';

const PAGE_SIZE = 40;

type Product = DepositProduct | LoanProduct;

interface Props {
  products: Product[];
  type: 'deposit' | 'loan';
}

const SOURCE_LABEL: Record<string, string> = {
  fss_api: 'FSS',
  kfb_scrape: '은행연합회',
  crefia_scrape: '여신금융협회',
  manual: '수동입력',
};
const TYPE_LABEL: Record<string, string> = {
  bank: '은행', capital: '캐피탈', savings_bank: '저축은행', insurance: '보험',
};
const SOURCE_COLOR: Record<string, string> = {
  fss_api: 'bg-blue-100 text-blue-700',
  kfb_scrape: 'bg-purple-100 text-purple-700',
  crefia_scrape: 'bg-orange-100 text-orange-700',
  manual: 'bg-green-100 text-green-700',
};
// 출처별 포털 URL (출처 뱃지 클릭 시)
const SOURCE_PORTAL_URL: Record<string, string> = {
  fss_api:       'https://finlife.fss.or.kr/consumer/products/depositProductList.do',
  kfb_scrape:    'https://portal.kfb.or.kr/compare/loan_snmindustry.php',
  crefia_scrape: 'https://gongsi.crefia.or.kr/portal/indvBizLoan/indvBizLoanSearch',
};
// 기관별 공식 홈페이지 (기관명 클릭 시)
const INSTITUTION_HOME_URL: Record<string, string> = {
  'KB국민은행': 'https://www.kbstar.com', '국민은행': 'https://www.kbstar.com',
  '신한은행': 'https://www.shinhanbank.com',
  '우리은행': 'https://www.wooribank.com',
  'KEB하나은행': 'https://www.kebhana.com', '하나은행': 'https://www.kebhana.com',
  'NH농협은행': 'https://banking.nonghyup.com', '농협은행': 'https://banking.nonghyup.com',
  'IBK기업은행': 'https://www.ibk.co.kr', '기업은행': 'https://www.ibk.co.kr',
  'Sh수협은행': 'https://www.suhyup-bank.com', '수협은행': 'https://www.suhyup-bank.com',
  'SC제일은행': 'https://www.standardchartered.co.kr',
  '한국씨티은행': 'https://www.citibank.co.kr', '씨티은행': 'https://www.citibank.co.kr',
  'KDB산업은행': 'https://www.kdb.co.kr', '산업은행': 'https://www.kdb.co.kr',
  '광주은행': 'https://www.kjbank.com',
  'JB전북은행': 'https://www.jbbank.co.kr', '전북은행': 'https://www.jbbank.co.kr',
  'BNK부산은행': 'https://www.busanbank.co.kr', '부산은행': 'https://www.busanbank.co.kr',
  'BNK경남은행': 'https://www.knbank.co.kr', '경남은행': 'https://www.knbank.co.kr',
  'DGB대구은행': 'https://www.dgb.co.kr', '대구은행': 'https://www.dgb.co.kr',
  '제주은행': 'https://www.jejubank.co.kr',
  '카카오뱅크': 'https://www.kakaobank.com',
  '케이뱅크': 'https://www.kbanknow.com',
  '토스뱅크': 'https://www.tossbank.com',
  'KB캐피탈': 'https://www.kbcapital.co.kr',
  '신한캐피탈': 'https://www.shinhancapital.com',
  '우리금융캐피탈': 'https://www.wooricap.com',
  '현대캐피탈': 'https://www.hyundaicapital.com',
  '롯데캐피탈': 'https://www.lottecapital.co.kr',
  '아주캐피탈': 'https://www.ajucapital.co.kr',
  '메리츠캐피탈': 'https://www.meritzc.co.kr',
  'JB우리캐피탈': 'https://www.jbwooricap.com',
};
const DEPOSIT_TYPE_LABEL: Record<string, string> = {
  fixed_deposit: '정기예금', installment_saving: '정기적금', free_saving: '자유적금',
};

export default function ProductTable({ products, type }: Props) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<'minRate' | 'maxRate' | 'institutionName'>('minRate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [filterInst, setFilterInst] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const instTypes = Array.from(new Set(products.map((p) => p.institutionType)));

  const filtered = products
    .filter((p) => {
      const q = search.toLowerCase();
      return (
        (filterInst === 'all' || p.institutionType === filterInst) &&
        (p.productName.toLowerCase().includes(q) ||
          p.institutionName.toLowerCase().includes(q) ||
          (p.features || '').toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      let av: string | number = a[sortKey as keyof typeof a] as string | number;
      let bv: string | number = b[sortKey as keyof typeof b] as string | number;
      if (typeof av === 'string') av = av.toLowerCase();
      if (typeof bv === 'string') bv = bv.toLowerCase();
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

  // 필터·정렬 변경 시 첫 페이지로
  useEffect(() => { setPage(1); }, [search, filterInst, sortKey, sortDir]);

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('asc'); }
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const SortIcon = ({ k }: { k: string }) =>
    sortKey === k ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ' ↕';

  const handleExport = () => {
    if (type === 'deposit') {
      exportDepositsToExcel(filtered as DepositProduct[]);
    } else {
      exportLoansToExcel(filtered as LoanProduct[]);
    }
  };

  const toggleExpand = (id: string) => setExpandedId((prev) => (prev === id ? null : id));

  return (
    <div>
      {/* 필터 바 */}
      <div className="flex flex-wrap gap-2 mb-4">
        <input
          type="text"
          placeholder="기관명·상품명·특이사항 검색"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm flex-1 min-w-[160px] focus:outline-none focus:ring-2 focus:ring-blue-300"
        />
        <select
          value={filterInst}
          onChange={(e) => setFilterInst(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
        >
          <option value="all">전체 금융기관</option>
          {instTypes.map((t) => (
            <option key={t} value={t}>{TYPE_LABEL[t] || t}</option>
          ))}
        </select>
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-sm text-gray-500">{filtered.length}개</span>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 bg-green-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
            </svg>
            <span className="hidden sm:inline">엑셀 저장</span>
          </button>
        </div>
      </div>

      {/* 모바일: 카드 뷰 */}
      <div className="md:hidden space-y-3">
        {paged.length === 0 && filtered.length === 0 && (
          <div className="text-center py-8 text-gray-400 text-sm">데이터가 없습니다</div>
        )}
        {paged.map((p) => {
          const loan = type === 'loan' ? (p as LoanProduct) : null;
          const dep = type === 'deposit' ? (p as DepositProduct) : null;
          const isExpanded = expandedId === p.id;
          const instHomeUrl = INSTITUTION_HOME_URL[p.institutionName];
          return (
            <div key={p.id} className="bg-white rounded-xl border shadow-sm overflow-hidden">
              <div
                className="p-4 cursor-pointer"
                onClick={() => toggleExpand(p.id)}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex-1 min-w-0">
                    {instHomeUrl ? (
                      <a href={instHomeUrl} target="_blank" rel="noopener noreferrer"
                        className="font-semibold text-blue-700 text-sm truncate hover:underline block"
                        onClick={(e) => e.stopPropagation()}>
                        {p.institutionName}
                      </a>
                    ) : (
                      <div className="font-semibold text-gray-900 text-sm truncate">{p.institutionName}</div>
                    )}
                    {p.sourceUrl ? (
                      <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-gray-500 mt-0.5 truncate hover:text-blue-600 hover:underline block"
                        onClick={(e) => e.stopPropagation()}>
                        {p.productName}
                      </a>
                    ) : (
                      <div className="text-xs text-gray-500 mt-0.5 truncate">{p.productName}</div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-blue-700 font-mono font-bold text-sm">
                      {p.minRate > 0 ? `${p.minRate.toFixed(2)}%` : '-'}
                    </div>
                    <div className="text-red-600 font-mono font-bold text-sm">
                      {p.maxRate > 0 ? `${p.maxRate.toFixed(2)}%` : '-'}
                    </div>
                    <div className="text-gray-400 text-xs mt-0.5">최저/최고</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-gray-400">{TYPE_LABEL[p.institutionType]}</span>
                  {dep && <span className="text-xs text-gray-400">{DEPOSIT_TYPE_LABEL[dep.depositType]}</span>}
                  {loan?.avgRate && (
                    <span className="text-xs text-gray-500">평균 {loan.avgRate.toFixed(2)}%</span>
                  )}
                  <span className={`px-1.5 py-0.5 rounded-full text-xs font-medium ${SOURCE_COLOR[p.source] || 'bg-gray-100 text-gray-600'}`}>
                    {SOURCE_LABEL[p.source]}
                  </span>
                  {p.features && (
                    <span className="text-xs text-blue-500 ml-auto">
                      {isExpanded ? '▲ 접기' : '▼ 특이사항'}
                    </span>
                  )}
                </div>
              </div>
              {isExpanded && p.features && (
                <div className="px-4 pb-4 pt-0 border-t bg-amber-50">
                  <div className="text-xs font-semibold text-amber-700 mb-1 mt-3">특이사항</div>
                  <p className="text-xs text-amber-900 leading-relaxed whitespace-pre-wrap">{p.features}</p>
                  {loan?.requirements && (
                    <>
                      <div className="text-xs font-semibold text-amber-700 mb-1 mt-2">자격요건</div>
                      <p className="text-xs text-amber-900 leading-relaxed">{loan.requirements}</p>
                    </>
                  )}
                  {loan?.loanLimit && (
                    <div className="text-xs text-gray-600 mt-1">한도: {loan.loanLimit}</div>
                  )}
                  {loan?.repaymentMethod && (
                    <div className="text-xs text-gray-600">상환: {loan.repaymentMethod}</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 모바일 페이징 */}
      {filtered.length > PAGE_SIZE && (
        <Pagination page={page} totalPages={totalPages} total={filtered.length} onPage={setPage} />
      )}

      {/* 데스크톱: 테이블 뷰 + 데스크톱 페이징 */}
      <div className="hidden md:block overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-600 whitespace-nowrap">
            <tr>
              <th className="px-4 py-3 text-left font-medium cursor-pointer select-none" onClick={() => toggleSort('institutionName')}>
                금융기관<SortIcon k="institutionName" />
              </th>
              <th className="px-4 py-3 text-left font-medium">구분</th>
              <th className="px-4 py-3 text-left font-medium">상품명</th>
              {type === 'deposit' && <th className="px-4 py-3 text-left font-medium">종류</th>}
              {type === 'loan' && <th className="px-4 py-3 text-left font-medium">대출대상</th>}
              <th className="px-4 py-3 text-right font-medium cursor-pointer select-none" onClick={() => toggleSort('minRate')}>
                최저금리<SortIcon k="minRate" />
              </th>
              <th className="px-4 py-3 text-right font-medium cursor-pointer select-none" onClick={() => toggleSort('maxRate')}>
                최고금리<SortIcon k="maxRate" />
              </th>
              {type === 'loan' && <th className="px-4 py-3 text-right font-medium">평균금리</th>}
              <th className="px-4 py-3 text-left font-medium">특이사항</th>
              <th className="px-4 py-3 text-center font-medium">출처</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {paged.length === 0 && filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-gray-400">데이터가 없습니다</td>
              </tr>
            )}
            {paged.map((p) => {
              const loan = type === 'loan' ? (p as LoanProduct) : null;
              const dep = type === 'deposit' ? (p as DepositProduct) : null;
              const isExpanded = expandedId === p.id;
              const hasDetail = !!(p.features || loan?.requirements || loan?.loanLimit || loan?.repaymentMethod);
              const instHomeUrl = INSTITUTION_HOME_URL[p.institutionName];
              return (
                <>
                  <tr
                    key={p.id}
                    className={`transition-colors cursor-pointer ${isExpanded ? 'bg-amber-50' : 'hover:bg-blue-50'}`}
                    onClick={() => hasDetail && toggleExpand(p.id)}
                  >
                    <td className="px-4 py-3 font-medium whitespace-nowrap">
                      {instHomeUrl ? (
                        <a href={instHomeUrl} target="_blank" rel="noopener noreferrer"
                          className="text-blue-700 hover:underline"
                          onClick={(e) => e.stopPropagation()}>
                          {p.institutionName}
                        </a>
                      ) : (
                        <span className="text-gray-900">{p.institutionName}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{TYPE_LABEL[p.institutionType]}</td>
                    <td className="px-4 py-3 text-gray-800">
                      {p.sourceUrl ? (
                        <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer"
                          className="hover:text-blue-600 hover:underline flex items-center gap-1 group"
                          onClick={(e) => e.stopPropagation()}>
                          {p.productName}
                          <svg className="w-3 h-3 text-gray-400 group-hover:text-blue-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        </a>
                      ) : p.productName}
                    </td>
                    {dep && (
                      <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                        {DEPOSIT_TYPE_LABEL[dep.depositType] || dep.depositType}
                      </td>
                    )}
                    {loan && <td className="px-4 py-3 text-gray-500 text-xs">{loan.loanTarget}</td>}
                    <td className="px-4 py-3 text-right font-mono text-blue-700 font-bold whitespace-nowrap">
                      {p.minRate > 0 ? `${p.minRate.toFixed(2)}%` : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-red-600 font-bold whitespace-nowrap">
                      {p.maxRate > 0 ? `${p.maxRate.toFixed(2)}%` : '-'}
                    </td>
                    {loan && (
                      <td className="px-4 py-3 text-right font-mono text-gray-600 whitespace-nowrap">
                        {loan.avgRate ? `${loan.avgRate.toFixed(2)}%` : '-'}
                      </td>
                    )}
                    <td className="px-4 py-3 text-xs max-w-[260px]">
                      {p.features ? (
                        <div className="flex items-start gap-1">
                          <span className={`leading-relaxed ${isExpanded ? 'text-amber-800 whitespace-pre-wrap' : 'text-gray-500 line-clamp-2'}`}>
                            {p.features}
                          </span>
                          {!isExpanded && p.features.length > 60 && (
                            <span className="text-blue-400 shrink-0 mt-0.5">▼</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-300">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      {SOURCE_PORTAL_URL[p.source] ? (
                        <a href={SOURCE_PORTAL_URL[p.source]} target="_blank" rel="noopener noreferrer"
                          className={`px-2 py-0.5 rounded-full text-xs font-medium hover:opacity-80 transition-opacity ${SOURCE_COLOR[p.source] || 'bg-gray-100 text-gray-600'}`}
                          onClick={(e) => e.stopPropagation()}>
                          {SOURCE_LABEL[p.source] || p.source}
                        </a>
                      ) : (
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${SOURCE_COLOR[p.source] || 'bg-gray-100 text-gray-600'}`}>
                          {SOURCE_LABEL[p.source] || p.source}
                        </span>
                      )}
                    </td>
                  </tr>
                  {isExpanded && (loan?.requirements || loan?.loanLimit || loan?.repaymentMethod || loan?.loanPeriod) && (
                    <tr key={`${p.id}-detail`} className="bg-amber-50">
                      <td colSpan={9} className="px-6 py-3">
                        <div className="flex flex-wrap gap-4 text-xs text-amber-900">
                          {loan?.loanTarget && (
                            <div><span className="font-semibold text-amber-700">대출대상:</span> {loan.loanTarget}</div>
                          )}
                          {loan?.loanLimit && (
                            <div><span className="font-semibold text-amber-700">대출한도:</span> {loan.loanLimit}</div>
                          )}
                          {loan?.loanPeriod && (
                            <div><span className="font-semibold text-amber-700">대출기간:</span> {loan.loanPeriod}</div>
                          )}
                          {loan?.repaymentMethod && (
                            <div><span className="font-semibold text-amber-700">상환방식:</span> {loan.repaymentMethod}</div>
                          )}
                          {loan?.rateType && (
                            <div><span className="font-semibold text-amber-700">금리유형:</span> {loan.rateType}</div>
                          )}
                          {loan?.requirements && (
                            <div className="w-full"><span className="font-semibold text-amber-700">자격요건:</span> {loan.requirements}</div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
      {filtered.length > PAGE_SIZE && (
        <Pagination page={page} totalPages={totalPages} total={filtered.length} onPage={setPage} />
      )}
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages: (number | '...')[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('...');
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push('...');
    pages.push(totalPages);
  }

  return (
    <div className="flex items-center justify-between mt-4 px-1">
      <span className="text-xs text-gray-500">
        {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} / {total}개
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPage(page - 1)}
          disabled={page === 1}
          className="px-2 py-1 text-sm rounded border disabled:opacity-30 hover:bg-gray-50"
        >
          ‹
        </button>
        {pages.map((p, i) =>
          p === '...' ? (
            <span key={`ellipsis-${i}`} className="px-1 text-gray-400 text-sm">…</span>
          ) : (
            <button
              key={p}
              onClick={() => onPage(p as number)}
              className={`px-2.5 py-1 text-sm rounded border ${page === p ? 'bg-blue-600 text-white border-blue-600' : 'hover:bg-gray-50'}`}
            >
              {p}
            </button>
          )
        )}
        <button
          onClick={() => onPage(page + 1)}
          disabled={page === totalPages}
          className="px-2 py-1 text-sm rounded border disabled:opacity-30 hover:bg-gray-50"
        >
          ›
        </button>
      </div>
    </div>
  );
}
