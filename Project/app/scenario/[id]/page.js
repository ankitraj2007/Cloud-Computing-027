import Link from 'next/link';
import { notFound } from 'next/navigation';
import Results from '@/components/Results';
import { isValidScenarioId } from '@/lib/validate';
import { getScenarioById, hasDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function ScenarioPage({ params }) {
  const { id } = await params;

  if (!isValidScenarioId(id)) {
    notFound();
  }

  if (!hasDatabase()) {
    return (
      <section>
        <h1>Database not configured</h1>
        <p>Set <code>DATABASE_URL</code> in your environment to view saved scenarios.</p>
        <Link className="btn" href="/">
          Back to advisor
        </Link>
      </section>
    );
  }

  let scenario = null;
  try {
    scenario = await getScenarioById(id);
  } catch {
    return (
      <section>
        <h1>Could not load scenario</h1>
        <p>The database returned an error while fetching this scenario.</p>
        <Link className="btn" href="/compare">
          Back to compare
        </Link>
      </section>
    );
  }

  if (!scenario) {
    notFound();
  }

  const { input } = scenario;

  return (
    <>
      <header>
        <h1>{scenario.name}</h1>
        <p>
          Saved{' '}
          {new Date(scenario.createdAt).toLocaleString('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}{' '}
          · {input.users} users · {input.storage} GB storage · {input.transfer} GB/mo transfer
          {input.osControl ? ' · OS control' : ''}
          {input.onCampus ? ' · On-campus' : ''}
          {input.shared ? ' · Shared' : ''}
        </p>
        <div className="actions no-print">
          <Link className="btn ghost" href="/">
            New estimate
          </Link>
          <Link className="btn ghost" href="/compare">
            Compare all
          </Link>
        </div>
      </header>

      <Results r={scenario.result} />
    </>
  );
}
