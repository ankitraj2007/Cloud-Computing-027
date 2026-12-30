import Link from 'next/link';
import { CFG } from '@/config';

export default function HowPage() {
  const cur = CFG.currency;

  return (
    <>
      <header>
        <h1>How CloudWise decides</h1>
        <p>Transparent rules, ABES Cloud rate card, and simulation formulas behind every verdict.</p>
      </header>

      <section>
        <h3>1. Deployment model rules (NIST taxonomy)</h3>
        <table>
          <thead>
            <tr>
              <th>Data on campus</th>
              <th>Shared with institutions</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>No</td>
              <td>No</td>
              <td><b>Public Cloud</b></td>
            </tr>
            <tr>
              <td>No</td>
              <td>Yes</td>
              <td><b>Community Cloud</b></td>
            </tr>
            <tr>
              <td>Yes</td>
              <td>No</td>
              <td><b>Private Cloud</b> (or <b>Hybrid Cloud</b> if peak RPS &gt; {CFG.onprem.cap})</td>
            </tr>
            <tr>
              <td>Yes</td>
              <td>Yes</td>
              <td><b>Community Cloud</b> (or <b>Hybrid Cloud</b> if peak RPS &gt; {CFG.onprem.cap})</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section>
        <h3>2. Service model rules</h3>
        <ul>
          <li>
            If <b>Needs OS-level control</b> is checked → <b>IaaS</b> (PaaS and SaaS do not grant root/OS access).
          </li>
          <li>
            If <b>Data must stay on campus</b> is checked → compares <b>IaaS</b> and <b>PaaS</b> only (SaaS is excluded for strict residency).
          </li>
          <li>
            Otherwise → evaluates <b>IaaS</b>, <b>PaaS</b>, and <b>SaaS</b> and recommends the lowest monthly cost option.
          </li>
        </ul>
      </section>

      <section>
        <h3>3. ABES Cloud rate card (from <code>config.js</code>)</h3>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Resource</th>
                <th>Price</th>
                <th>Capacity / Notes</th>
              </tr>
            </thead>
            <tbody>
              {CFG.vm.map((v) => (
                <tr key={v.name}>
                  <td>IaaS — {v.name} VM</td>
                  <td>{cur}{v.price}/instance-hr</td>
                  <td>{v.cap} RPS raw ({v.cap * CFG.util} RPS at {CFG.util * 100}% target)</td>
                </tr>
              ))}
              <tr>
                <td>IaaS / PaaS Reserved discount</td>
                <td>{CFG.reservedOff * 100}% off</td>
                <td>Beats on-demand above {(1 - CFG.reservedOff) * 100}% average utilization</td>
              </tr>
              <tr>
                <td>PaaS managed instance</td>
                <td>{cur}{CFG.paas.price}/instance-hr</td>
                <td>{CFG.paas.cap} RPS raw ({CFG.paas.cap * CFG.util} RPS at {CFG.util * 100}% target)</td>
              </tr>
              <tr>
                <td>SaaS license</td>
                <td>{cur}{CFG.saasUser}/user-mo</td>
                <td>All-inclusive (hosting, storage &amp; transfer bundled)</td>
              </tr>
              <tr>
                <td>On-premise hardware</td>
                <td>{cur}{CFG.onprem.cost.toLocaleString('en-IN')} + {cur}{CFG.onprem.upkeep.toLocaleString('en-IN')}/mo</td>
                <td>Amortized over {CFG.onprem.months} months; {CFG.onprem.cap} RPS cap</td>
              </tr>
              <tr>
                <td>Storage &amp; outbound transfer</td>
                <td>{cur}{CFG.storage}/GB &amp; {cur}{CFG.transfer}/GB</td>
                <td>Billed monthly on non-SaaS plans</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h3>4. Elasticity &amp; mixed-plan simulation</h3>
        <ul>
          <li>
            <b>Billing month:</b> {CFG.days} days ({CFG.hours} hours).
          </li>
          <li>
            <b>Target utilization:</b> {CFG.util * 100}% with a minimum of {CFG.min} running instance.
          </li>
          <li>
            <b>Scale-up delay:</b> {CFG.scaleDelay} hour(s) on a cyclic 24-hour curve. Scaling down takes effect immediately; scaling up lags by {CFG.scaleDelay} hour(s), highlighting any unserved shortfall.
          </li>
          <li>
            <b>Mixed reserved + burst plan:</b> Searches every integer baseline <code>b</code> from 0 to peak instances and picks the exact lowest-cost split between reserved base ({CFG.reservedOff * 100}% off 24×7) and hourly on-demand burst.
          </li>
          <li>
            <b>Break-even vs On-Premise:</b>{' '}
            <code>upfrontCost / (cloudMonthly - (onpremUpkeep + dataCost))</code> months (only when cloud exceeds ongoing upkeep + data).
          </li>
        </ul>
        <Link className="btn" href="/">
          Try the advisor
        </Link>
      </section>
    </>
  );
}
