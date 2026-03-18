'use client';
import { useEffect, useState, useCallback } from 'react';
import ManualProductForm from '@/components/products/ManualProductForm';
import { ManualProduct } from '@/lib/types';

const SOURCE_LABEL: Record<string, string> = {
  fss_api: 'FSS',
  kfb_scrape: '은행연합회',
  crefia_scrape: '여신금융협회',
  manual: '수동입력',
};

export default function AdminPage() {
  const [products, setProducts] = useState<ManualProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/manual-products')
      .then((r) => r.json())
      .then((d) => setProducts(d.data ?? []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: string) => {
    if (!confirm('상품을 삭제하시겠습니까?')) return;
    setDeleting(id);
    await fetch(`/api/manual-products?id=${id}`, { method: 'DELETE' });
    setDeleting(null);
    load();
  };

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">수동 상품 관리</h1>
        <p className="text-gray-500 mt-1 text-sm">
          스크래핑이 되지 않는 은행/캐피탈 상품을 직접 입력하여 관리합니다.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 md:gap-6">
        {/* 폼 */}
        <div className="md:col-span-2">
          <ManualProductForm onSaved={load} />
        </div>

        {/* 목록 */}
        <div className="md:col-span-3">
          <div className="bg-white rounded-xl border">
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="font-semibold text-gray-800 text-sm">등록된 수동 상품</h3>
              <span className="text-xs text-gray-500">{products.length}개</span>
            </div>

            {loading && (
              <div className="p-8 text-center text-gray-400 text-sm">불러오는 중...</div>
            )}

            {!loading && products.length === 0 && (
              <div className="p-8 text-center text-gray-400 text-sm">
                등록된 상품이 없습니다.<br />왼쪽 폼에서 상품을 추가하세요.
              </div>
            )}

            {!loading && products.length > 0 && (
              <div className="divide-y">
                {products.map((p) => (
                  <div key={p.id} className="p-4 flex items-start justify-between hover:bg-gray-50">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm text-gray-900 truncate">{p.productName}</span>
                        <span className={`px-1.5 py-0.5 rounded text-xs ${p.category === 'loan' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                          {p.category === 'loan' ? '대출' : '수신'}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 mb-1">{p.institutionName}</div>
                      <div className="text-xs font-mono">
                        <span className="text-blue-700">{p.minRate}%</span>
                        <span className="text-gray-400 mx-1">~</span>
                        <span className="text-red-600">{p.maxRate}%</span>
                        {p.avgRate != null && <span className="text-gray-500 ml-1">(평균 {p.avgRate}%)</span>}
                      </div>
                      {p.features && <div className="text-xs text-gray-400 mt-1 truncate">{p.features}</div>}
                    </div>
                    <button
                      onClick={() => handleDelete(p.id)}
                      disabled={deleting === p.id}
                      className="ml-3 text-red-400 hover:text-red-600 text-xs px-2 py-1 rounded hover:bg-red-50 transition-colors disabled:opacity-50"
                    >
                      삭제
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
