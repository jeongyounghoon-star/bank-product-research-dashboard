'use client';
import { useState } from 'react';
import { ManualProduct, InstitutionType, LoanType, DepositType } from '@/lib/types';

interface Props {
  initial?: Partial<ManualProduct>;
  onSaved: () => void;
}

const emptyForm: Partial<ManualProduct> = {
  institutionName: '',
  institutionType: 'bank',
  productName: '',
  category: 'loan',
  loanTarget: '개인사업자',
  loanType: 'credit',
  depositType: 'fixed_deposit',
  joinWay: '',
  minRate: 0,
  maxRate: 0,
  features: '',
};

export default function ManualProductForm({ initial, onSaved }: Props) {
  const [form, setForm] = useState<Partial<ManualProduct>>({ ...emptyForm, ...initial });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (key: keyof ManualProduct, value: unknown) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/manual-products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, source: 'manual' }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setForm({ ...emptyForm });
      onSaved();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border p-6 space-y-4">
      <h3 className="font-semibold text-gray-800">상품 수동 등록</h3>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">금융기관명 *</label>
          <input
            required
            value={form.institutionName}
            onChange={(e) => set('institutionName', e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            placeholder="예: 광주은행"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">기관 구분</label>
          <select
            value={form.institutionType}
            onChange={(e) => set('institutionType', e.target.value as InstitutionType)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          >
            <option value="bank">은행</option>
            <option value="capital">캐피탈</option>
            <option value="savings_bank">저축은행</option>
            <option value="insurance">보험</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">상품명 *</label>
          <input
            required
            value={form.productName}
            onChange={(e) => set('productName', e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            placeholder="예: 사업자 신용대출"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">상품 카테고리</label>
          <select
            value={form.category}
            onChange={(e) => set('category', e.target.value as 'deposit' | 'loan')}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          >
            <option value="loan">대출 상품</option>
            <option value="deposit">수신 상품</option>
          </select>
        </div>
      </div>

      {form.category === 'loan' && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">대출대상</label>
            <input
              value={form.loanTarget}
              onChange={(e) => set('loanTarget', e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              placeholder="개인사업자"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">담보 구분</label>
            <select
              value={form.loanType}
              onChange={(e) => set('loanType', e.target.value as LoanType)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              <option value="credit">신용</option>
              <option value="collateral">담보</option>
              <option value="guarantee">보증</option>
            </select>
          </div>
        </div>
      )}

      {form.category === 'deposit' && (
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">수신 종류</label>
          <select
            value={form.depositType}
            onChange={(e) => set('depositType', e.target.value as DepositType)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          >
            <option value="fixed_deposit">정기예금</option>
            <option value="installment_saving">정기적금</option>
            <option value="free_saving">자유적금</option>
          </select>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">최저금리 (%)</label>
          <input
            type="number" step="0.01" min="0" max="100"
            value={form.minRate}
            onChange={(e) => set('minRate', parseFloat(e.target.value))}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">최고금리 (%)</label>
          <input
            type="number" step="0.01" min="0" max="100"
            value={form.maxRate}
            onChange={(e) => set('maxRate', parseFloat(e.target.value))}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        {form.category === 'loan' && (
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">평균금리 (%)</label>
            <input
              type="number" step="0.01" min="0" max="100"
              value={form.avgRate ?? ''}
              onChange={(e) => set('avgRate', parseFloat(e.target.value))}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">특이사항/특징</label>
        <textarea
          value={form.features}
          onChange={(e) => set('features', e.target.value)}
          rows={2}
          className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 resize-none"
          placeholder="우대조건, 특이사항 등"
        />
      </div>

      {error && <p className="text-red-500 text-sm">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full bg-blue-600 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
      >
        {saving ? '저장 중...' : '상품 등록'}
      </button>
    </form>
  );
}
