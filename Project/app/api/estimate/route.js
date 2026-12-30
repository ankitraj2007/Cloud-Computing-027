import { NextResponse } from 'next/server';
import { validateWorkload } from '@/lib/validate';
import { estimate } from '@/lib/calc';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ errors: ['Invalid JSON payload.'] }, { status: 400 });
  }

  const { errors, data } = validateWorkload(body, { requireName: false });
  if (errors.length > 0) {
    return NextResponse.json({ errors }, { status: 400 });
  }

  const result = estimate(data);
  return NextResponse.json(result, { status: 200 });
}
