import { NextResponse } from 'next/server';
import {
  fetchBusinessByIndustry,
  fetchBusinessByRegion,
  fetchPopulationByAge,
} from '@/lib/kosis-api';

export const revalidate = 86400; // 24시간 캐시 (통계는 자주 안 바뀜)

export async function GET() {
  const [byIndustry, byRegion, byAge] = await Promise.all([
    fetchBusinessByIndustry(),
    fetchBusinessByRegion(),
    fetchPopulationByAge(),
  ]);

  return NextResponse.json({
    success: true,
    fetchedAt: new Date().toISOString(),
    data: { byIndustry, byRegion, byAge },
  });
}
