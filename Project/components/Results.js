'use client';

function formatMoney(n, cur = '₹') {
  return `${cur}${Math.round(n).toLocaleString('en-IN')}`;
}

function ElasticityChart({ elasticity }) {
  const W = 520;
  const H = 220;
  const padL = 44;
  const padR = 12;
  const padT = 14;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const hours = elasticity.hours;
  const maxY = Math.max(
    10,
    elasticity.fixedCapacityRps,
    ...hours.map((h) => h.need),
    ...hours.map((h) => h.capacity)
  );

  const x = (i) => padL + (i / 23) * innerW;
  const y = (v) => padT + innerH - (v / maxY) * innerH;

  const linePath = (key) =>
    hours.map((h, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(h[key]).toFixed(1)}`).join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f));
  const barW = innerW / 23;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="24-hour demand vs served capacity chart">
      {/* Horizontal grid & y-axis labels */}
      {yTicks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#e8f1fb" strokeWidth="1" />
          <text x={padL - 6} y={y(t) + 4} textAnchor="end">
            {t}
          </text>
        </g>
      ))}

      {/* Shaded shortfall bars */}
      {hours.map((h, i) =>
        h.unserved > 0 ? (
          <rect
            key={h.hour}
            className="bad"
            x={Math.max(padL, x(i) - barW / 2)}
            y={y(h.need)}
            width={Math.min(barW, W - padR - Math.max(padL, x(i) - barW / 2))}
            height={Math.max(2, y(h.capacity) - y(h.need))}
          />
        ) : null
      )}

      {/* Lines */}
      <path className="fixed" d={linePath('fixed')} />
      <path className="served" d={linePath('served')} />
      <path className="need" d={linePath('need')} />

      {/* X-axis hour ticks */}
      {[0, 4, 8, 12, 16, 20, 23].map((hr) => (
        <text key={hr} x={x(hr)} y={H - 8} textAnchor="middle">
          {hr}h
        </text>
      ))}
    </svg>
  );
}

export default function Results({ r }) {
  const cur = r.meta?.currency || '₹';
  const { recommendation, costs, breakdown, elasticity, mixedPlan, breakEven } = r;
  const maxTotal = Math.max(1, ...costs.map((c) => c.total));
  const sortedCosts = [...costs].sort((a, b) => a.total - b.total);
  const lowestTotal = sortedCosts[0]?.total ?? 0;

  return (
    <>
      <section className="verdict">
        <div>
          <small>Recommended service model</small>
          <h2>{recommendation.serviceModel}</h2>
          <p>{recommendation.plan}</p>
        </div>
        <div>
          <small>Deployment model</small>
          <h2>{recommendation.deploymentModel}</h2>
          <p>
            Peak {breakdown.peakRps} RPS · Avg {breakdown.avgRps} RPS ({breakdown.peakToAvg}×)
          </p>
        </div>
        <div>
          <small>Estimated monthly bill</small>
          <h2>{formatMoney(recommendation.monthlyCost, cur)}</h2>
          <p>
            Data: {formatMoney(breakdown.storageCost, cur)} storage +{' '}
            {formatMoney(breakdown.transferCost, cur)} transfer
          </p>
        </div>
      </section>

      <section>
        <h3>Why CloudWise recommends this</h3>
        <ul>
          {recommendation.reasons.map((reason, i) => (
            <li key={i}>{reason}</li>
          ))}
        </ul>
        {recommendation.warnings?.length > 0 &&
          recommendation.warnings.map((w, i) => (
            <div className="warnbox" key={i}>
              <b>Watch out:</b> {w}
            </div>
          ))}
        <div className="actions no-print">
          <button type="button" className="ghost" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>
      </section>

      <section>
        <h3>Monthly cost comparison</h3>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Plan</th>
                <th>Compute</th>
                <th>Data</th>
                <th>Monthly total</th>
              </tr>
            </thead>
            <tbody>
              {sortedCosts.map((c) => {
                const isBest = c.total === lowestTotal;
                const isRec =
                  c.model === recommendation.serviceModel &&
                  c.plan === recommendation.plan;
                return (
                  <tr key={c.key} className={isBest ? 'best' : undefined}>
                    <td>
                      <b>{c.model}</b>
                      {isBest && <span className="badge">Cheapest</span>}
                      {isRec && !isBest && <span className="badge warn">Recommended</span>}
                    </td>
                    <td>
                      {c.plan}
                      <small>{c.note}</small>
                    </td>
                    <td>{formatMoney(c.compute, cur)}</td>
                    <td>{formatMoney(c.data, cur)}</td>
                    <td>
                      <b>{formatMoney(c.total, cur)}</b>
                      <i style={{ width: `${Math.max(4, (c.total / maxTotal) * 100)}%` }} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="two">
        <section>
          <h3>
            Elasticity simulation ({elasticity.tier}, {elasticity.scaleDelayHours}h scale-up delay)
          </h3>
          <div className="legend">
            <span>
              <b style={{ background: 'var(--amber)' }} /> Demand (RPS)
            </span>
            <span>
              <b style={{ background: 'var(--green)' }} /> Served (autoscaling)
            </span>
            <span>
              <b style={{ borderTop: '3px dashed var(--ink)', height: 0 }} /> Fixed peak ({elasticity.fixedCapacityRps} RPS)
            </span>
            <span>
              <b style={{ background: '#f8c9c9' }} /> Shortfall
            </span>
          </div>
          <ElasticityChart elasticity={elasticity} />
          <div className="stats">
            <div className="stat">
              <strong>{elasticity.elasticityPct}%</strong>
              <small>Demand served</small>
            </div>
            <div className="stat">
              <strong>{elasticity.shortfallHours}h</strong>
              <small>Shortfall hours</small>
            </div>
            <div className="stat">
              <strong>{elasticity.avgUtilAutoPct}%</strong>
              <small>Autoscale util</small>
            </div>
            <div className="stat">
              <strong>{elasticity.wasteReductionPct}%</strong>
              <small>Waste reduced vs fixed</small>
            </div>
          </div>
        </section>

        <div>
          <section>
            <h3>Mixed reserved + burst plan ({mixedPlan.tier})</h3>
            <p>
              Keep <b>{mixedPlan.reservedCount} reserved</b> instance(s) running 24×7 and burst up to{' '}
              <b>+{mixedPlan.maxBurstCount} on-demand</b> instance(s) during peaks.
            </p>
            <div className="stats">
              <div className="stat">
                <strong>{formatMoney(mixedPlan.monthlyCost, cur)}</strong>
                <small>Monthly bill</small>
              </div>
              <div className="stat">
                <strong>{formatMoney(Math.max(0, mixedPlan.savingsVsOnDemand), cur)}</strong>
                <small>Saved vs pure autoscale</small>
              </div>
              <div className="stat">
                <strong>{formatMoney(Math.max(0, mixedPlan.savingsVsFixed), cur)}</strong>
                <small>Saved vs fixed peak</small>
              </div>
            </div>
            <p className="muted" style={{ fontSize: 14, marginTop: 10 }}>
              PaaS equivalent: {mixedPlan.paasAlternative.reservedCount} reserved + up to{' '}
              {mixedPlan.paasAlternative.maxBurstCount} burst ={' '}
              {formatMoney(mixedPlan.paasAlternative.monthlyCost, cur)}/mo.
            </p>
          </section>

          <section>
            <h3>Break-even analysis</h3>
            <p>
              <b>vs On-Premise:</b> {breakEven.onPremVerdict}
            </p>
            <p>
              <b>vs SaaS:</b> {breakEven.saasVerdict}
            </p>
            <p className="muted" style={{ fontSize: 14 }}>
              Reserved instances beat on-demand whenever average instance utilization stays above{' '}
              <b>{breakEven.reservedUtilBreakEvenPct}%</b>.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
