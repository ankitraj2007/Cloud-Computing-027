import { NextResponse } from 'next/server';
import { validateWorkload } from '@/lib/validate';
import { estimate } from '@/lib/calc';
import { createScenario, listScenarios, DbNotConfiguredError } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const scenarios = await listScenarios();
    return NextResponse.json({ scenarios }, { status: 200 });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ errors: [err.message] }, { status: 503 });
    }
    console.error('GET /api/scenarios failed:', err);
    return NextResponse.json(
      { errors: ['Failed to load saved scenarios.'] },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ errors: ['Invalid JSON payload.'] }, { status: 400 });
  }

  const { errors, data } = validateWorkload(body, { requireName: true });
  if (errors.length > 0) {
    return NextResponse.json({ errors }, { status: 400 });
  }

  const { name, ...workload } = data;
  const result = estimate(workload);

  try {
    const saved = await createScenario({ name, input: data, result });
    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ errors: [err.message] }, { status: 503 });
    }
    console.error('POST /api/scenarios failed:', err);
    return NextResponse.json(
      { errors: ['Failed to save scenario to database.'] },
      { status: 500 }
    );
  }
}
