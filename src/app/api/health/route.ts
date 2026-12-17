import { NextResponse } from 'next/server';
import { getSubqConfig } from '@/lib/subq-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cfg = getSubqConfig();
  return NextResponse.json({
    ok: true,
    service: 'clausemesh',
    liveOnly: true,
    subqConfigured: cfg.configured,
    filesApiSupported: true,
    defaultModels: {
      savant: 'subq-savant-1.4',
      snap: 'subq-snap-1.3',
    },
  });
}
