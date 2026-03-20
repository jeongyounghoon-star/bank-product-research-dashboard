'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

const nav = [
  { href: '/', label: '대시보드', icon: '📊' },
  { href: '/market', label: '시장환경 분석', icon: '🌐' },
  { href: '/analysis', label: '시장분석', icon: '📈' },
  { href: '/deposits', label: '수신상품', icon: '💰' },
  { href: '/personal-loans', label: '개인대출', icon: '👤' },
  { href: '/loans', label: '개인사업자대출', icon: '🏦' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* ─── 데스크톱 사이드바 ─── */}
      <aside className="hidden md:flex w-56 min-h-screen bg-gray-900 text-white flex-col shrink-0">
        <div className="p-5 border-b border-gray-700">
          <div className="text-xs text-blue-400 font-semibold uppercase tracking-wider mb-1">광주은행</div>
          <div className="text-sm font-bold leading-tight">금융상품<br />시장조사 대시보드</div>
        </div>
        <nav className="flex-1 p-3">
          {nav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 text-sm transition-colors ${
                  active ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-800'
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-gray-700 text-xs text-gray-500">
          신상품 개발 목적 시장조사용
        </div>
      </aside>

      {/* ─── 모바일 상단 헤더 ─── */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 bg-gray-900 text-white flex items-center justify-between px-4 h-14 shadow-lg">
        <div>
          <div className="text-xs text-blue-400 font-semibold">광주은행</div>
          <div className="text-sm font-bold leading-tight">시장조사 대시보드</div>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className="p-2 rounded-lg hover:bg-gray-700 transition-colors"
          aria-label="메뉴"
        >
          {open ? (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </header>

      {/* ─── 모바일 드로어 ─── */}
      {open && (
        <div className="md:hidden fixed inset-0 z-40" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <nav
            className="absolute top-14 left-0 right-0 bg-gray-900 text-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {nav.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 px-5 py-4 text-sm border-b border-gray-800 transition-colors ${
                    active ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-800'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {/* ─── 모바일 하단 탭바 ─── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t shadow-lg flex">
        {nav.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 flex flex-col items-center justify-center py-2 text-xs transition-colors ${
                active ? 'text-blue-600' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <span className="text-xl mb-0.5">{item.icon}</span>
              <span className="leading-tight text-center">{item.label.replace('개인사업자대출', '사업자대출')}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
