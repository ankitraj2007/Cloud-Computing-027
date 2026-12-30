import Link from 'next/link';
import { CFG, TEMPLATES } from '@/config';
import { estimate } from '@/lib/calc';
import { hasDatabase, listScenarios } from '@/lib/db';

export const dynamic = 'force-dynamic';

function formatMoney(n) {
  return `${CFG.currency}${Math.round(n).toLocaleString('en-IN')}`;
}

export default async function ComparePage() {
  const presets = Object.entries(TEMPLATES).map(([name, traffic]) => {
    const res = estimate({
      users: 200,
      storage: 50,
      transfer: 100,
      osControl: false,
      onCampus: false,
      shared: false,
      traffic,
    });
    return {
      name,
      users: 200,
      storage: 50,
      transfer: 100,
      serviceModel: res.recommendation.serviceModel,
      deploymentModel: res.recommendation.deploymentModel,
      monthlyCost: res.recommendation.monthlyCost,
      peakRps: res.breakdown.peakRps,
      shortfallHours: res.elasticity.shortfallHours,
      mixedCost: res.mixedPlan.monthlyCost,
      onPremCost: res.breakEven.onPremMonthlyTotal,
    };
  });

  let saved = [];
  let dbMessage = null;
  if (!hasDatabase()) {
    dbMessage = 'Set DATABASE_URL to persist and compare your own saved scenarios.';
  } else {
    try {
      saved = await listScenarios();
    } catch {
      dbMessage = 'Could not load saved scenarios from the database right now.';
    }
  }

  return (
    <>
      <header>
        <h1>Compare scenarios</h1>
        <p>Side-by-side comparison of preset workloads and your saved CloudWise scenarios.</p>
      </header>

      <section>
        <h3>Built-in template comparison</h3>
        <p className="muted">
          Baseline workload: 200 users, 50 GB storage, 100 GB/mo transfer, public cloud, no OS lock-in.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Template</th>
                <th>Service</th>
                <th>Deployment</th>
                <th>Peak RPS</th>
                <th>Shortfall</th>
                <th>Recommended/mo</th>
                <th>Mixed IaaS/mo</th>
                <th>On-Prem/mo</th>
              </tr>
            </thead>
            <tbody>
              {presets.map((p) => (
                <tr key={p.name}>
                  <td><b>{p.name}</b></td>
                  <td>{p.serviceModel}</td>
                  <td>{p.deploymentModel}</td>
                  <td>{p.peakRps}</td>
                  <td>{p.shortfallHours}h</td>
                  <td><b>{formatMoney(p.monthlyCost)}</b></td>
                  <td>{formatMoney(p.mixedCost)}</td>
                  <td>{formatMoney(p.onPremCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h3>Saved scenarios</h3>
        {dbMessage && <p className="muted">{dbMessage}</p>}
        {!dbMessage && saved.length === 0 && (
          <p className="muted">
            No scenarios saved yet. <Link href="/">Estimate a workload</Link> and click{' '}
            <b>Save scenario</b>.
          </p>
        )}
        {saved.length > 0 && (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Service</th>
                  <th>Deployment</th>
                  <th>Peak RPS</th>
                  <th>Shortfall</th>
                  <th>Monthly bill</th>
                  <th>Saved</th>
                </tr>
              </thead>
              <tbody>
                {saved.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/scenario/${s.id}`}>
                        <b>{s.name}</b>
                      </Link>
                    </td>
                    <td>{s.summary.serviceModel}</td>
                    <td>{s.summary.deploymentModel}</td>
                    <td>{s.summary.peakRps}</td>
                    <td>{s.summary.shortfallHours}h</td>
                    <td><b>{formatMoney(s.summary.monthlyCost)}</b></td>
                    <td>
                      <small>
                        {new Date(s.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
