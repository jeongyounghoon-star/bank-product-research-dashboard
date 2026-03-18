'use client';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, ZAxis,
} from 'recharts';

interface DataPoint {
  name: string;
  avgRate: number;
  maxRate: number;
  productCount: number;
  type: string;
}

interface Props {
  data: DataPoint[];
  xLabel: string;
  yLabel: string;
  title: string;
}

const TYPE_COLOR: Record<string, string> = {
  bank: '#2563eb',
  capital: '#7c3aed',
  savings_bank: '#ea580c',
  manual: '#16a34a',
};

export default function MarketPositionChart({ data, title }: Props) {
  return (
    <div className="bg-white rounded-xl border p-5">
      <h3 className="font-semibold text-gray-800 mb-1 text-sm">{title}</h3>
      <p className="text-xs text-gray-500 mb-4">X축: 최저금리, Y축: 최고금리 — 원 크기: 상품 수</p>
      <div className="flex gap-4 mb-3 flex-wrap">
        {Object.entries(TYPE_COLOR).map(([k, c]) => (
          <div key={k} className="flex items-center gap-1 text-xs text-gray-600">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: c }} />
            {{ bank: '은행', capital: '캐피탈', savings_bank: '저축은행', manual: '수동입력' }[k]}
          </div>
        ))}
      </div>
      {data.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-gray-400 text-sm">데이터 없음</div>
      ) : (
        <ResponsiveContainer width="100%" height={320}>
          <ScatterChart margin={{ top: 8, right: 24, bottom: 24, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="avgRate" name="평균금리" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} label={{ value: '평균금리', position: 'insideBottom', offset: -12, fontSize: 11 }} />
            <YAxis dataKey="maxRate" name="최고금리" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} label={{ value: '최고금리', angle: -90, position: 'insideLeft', fontSize: 11 }} />
            <ZAxis dataKey="productCount" range={[40, 300]} name="상품수" />
            <Tooltip
              cursor={{ strokeDasharray: '3 3' }}
              content={({ payload }) => {
                if (!payload?.length) return null;
                const d = payload[0].payload as DataPoint;
                return (
                  <div className="bg-white border rounded shadow p-2 text-xs">
                    <div className="font-semibold">{d.name}</div>
                    <div>평균금리: {d.avgRate}%</div>
                    <div>최고금리: {d.maxRate}%</div>
                    <div>상품수: {d.productCount}</div>
                  </div>
                );
              }}
            />
            <Scatter
              data={data}
              fill="#2563eb"
              shape={(props: any) => {
                const { cx, cy, payload } = props;
                const color = TYPE_COLOR[payload.type] || '#2563eb';
                return <circle cx={cx} cy={cy} r={props.r || 6} fill={color} fillOpacity={0.7} stroke={color} strokeWidth={1} />;
              }}
            />
          </ScatterChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
