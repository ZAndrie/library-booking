import { NextRequest } from 'next/server';
import { getUsageReports } from '@/backend/controllers/adminController';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return getUsageReports(req);
}
