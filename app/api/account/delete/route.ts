import type { NextRequest } from 'next/server';
import { handleAccountDeleteRequest } from '@/server/account-delete';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  return handleAccountDeleteRequest(req);
}
