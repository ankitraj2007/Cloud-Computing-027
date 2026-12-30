import { NextResponse } from 'next/server';
import { isValidScenarioId } from '@/lib/validate';
import { getScenarioById, DbNotConfiguredError } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const { id } = await params;

  if (!isValidScenarioId(id)) {
    return NextResponse.json({ errors: ['Invalid scenario ID.'] }, { status: 404 });
  }

  try {
    const scenario = await getScenarioById(id);
    if (!scenario) {
      return NextResponse.json({ errors: ['Scenario not found.'] }, { status: 404 });
    }
    return NextResponse.json(scenario, { status: 200 });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ errors: [err.message] }, { status: 503 });
    }
    console.error('GET /api/scenarios/[id] failed:', err);
    return NextResponse.json(
      { errors: ['Failed to load scenario.'] },
      { status: 500 }
    );
  }
}
