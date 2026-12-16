import { NextRequest } from 'next/server';
import { getLibraryAnalytics } from '@/backend/controllers/analyticsController';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return getLibraryAnalytics(req);
}
