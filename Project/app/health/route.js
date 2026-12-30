import { NextResponse } from 'next/server';
import { checkDbHealth } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const timestamp = new Date().toISOString();
  const rollNo = process.env.ROLL_NO || null;

  try {
    const db = await checkDbHealth();
    return NextResponse.json(
      {
        status: 'ok',
        service: 'cloudwise',
        rollNo,
        db: db.status,
        timestamp,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'cloudwise',
        rollNo,
        db: 'error',
        error: 'Database health check failed.',
        timestamp,
      },
      { status: 503 }
    );
  }
}
