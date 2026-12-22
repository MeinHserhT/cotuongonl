import { NextResponse } from 'next/server';
import { isFirebaseAdminAvailable } from '@/server/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'cotuongonl-web',
      adminConfigured: isFirebaseAdminAvailable(),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
