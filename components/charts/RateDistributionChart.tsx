'use client';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell,
} from 'recharts';

interface Props {
  data: { name: string; minRate: number; maxRate: number }[];
  targetMin?: number;
  targetMax?: number;
  title: string;
  highlight?: string; // 강조할 기관명 (광주은행)
}

export default function RateDistributionChart({ data, targetMin, targetMax, title, highlight }: Props) {
  const chartData = data
    .filter((d) => d.maxRate > 0)
    .map((d) => ({
      name: d.name,
      range: d.maxRate - d.minRate,
      base: d.minRate,
      minRate: d.minRate,
      maxRate: d.maxRate,
    }))
    .sort((a, b) => a.minRate - b.minRate);

  return (
    <div className="bg-white rounded-xl border p-5">
      <h3 className="font-semibold text-gray-800 mb-4 text-sm">{title}</h3>
      {chartData.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-gray-400 text-sm">데이터 없음</div>
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 28)}>
          <BarChart data={chartData} layout="vertical" margin={{ left: 80, right: 20, top: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              domain={['auto', 'auto']}
              tickFormatter={(v) => `${v}%`}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 11 }}
              width={80}
            />
            <Tooltip
              formatter={(_, name, props) => {
                const d = props.payload;
                return [`${d.minRate}% ~ ${d.maxRate}%`, '금리 범위'];
              }}
              labelFormatter={(label) => label}
            />
            {/* 투명 베이스바 (스택용) */}
            <Bar dataKey="base" stackId="a" fill="transparent" />
            {/* 금리 범위 바 */}
            <Bar dataKey="range" stackId="a" radius={[0, 3, 3, 0]}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.name === highlight ? '#2563eb' : '#93c5fd'}
                />
              ))}
            </Bar>
            {targetMin !== undefined && (
              <ReferenceLine x={targetMin} stroke="#dc2626" strokeDasharray="4 4" label={{ value: '목표최저', fontSize: 10, fill: '#dc2626' }} />
            )}
            {targetMax !== undefined && (
              <ReferenceLine x={targetMax} stroke="#16a34a" strokeDasharray="4 4" label={{ value: '목표최고', fontSize: 10, fill: '#16a34a' }} />
            )}
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
