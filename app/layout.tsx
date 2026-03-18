import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/layout/Sidebar';

export const metadata: Metadata = {
  title: '금융상품 시장조사 대시보드',
  description: '광주은행 신상품 개발을 위한 시장조사 대시보드',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="bg-gray-50 text-gray-900 antialiased">
        <div className="flex min-h-screen">
          <Sidebar />
          {/* 모바일: 상단 헤더(56px) + 하단 탭바(56px) 여백, 데스크톱: 없음 */}
          <main className="flex-1 overflow-auto pt-14 pb-16 md:pt-0 md:pb-0">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
