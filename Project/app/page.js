'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Results from '@/components/Results';
import { TEMPLATES } from '@/config';

export default function Home() {
  const router = useRouter();
  const [w, set] = useState({
    name: 'My startup',
    users: 200,
    storage: 50,
    transfer: 100,
    osControl: false,
    onCampus: false,
    shared: false,
    traffic: [...TEMPLATES['College ERP']],
  });
  const [r, setR] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const up = (k, v) => {
    set((prev) => ({ ...prev, [k]: v }));
    setR(null);
  };

  async function send(url, includeName) {
    setBusy(true);
    setMsg('');
    try {
      const payload = includeName
        ? w
        : {
            users: w.users,
            storage: w.storage,
            transfer: w.transfer,
            osControl: w.osControl,
            onCampus: w.onCampus,
            shared: w.shared,
            traffic: w.traffic,
          };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get('content-type') || '';
      const j = contentType.includes('application/json') ? await res.json() : null;

      if (!res.ok) {
        setMsg(
          Array.isArray(j?.errors) && j.errors.length > 0
            ? j.errors.join(' ')
            : `Request failed (HTTP ${res.status}).`
        );
      } else if (j?.id) {
        router.push(`/scenario/${j.id}`);
      } else if (j) {
        setR(j);
      } else {
        setMsg('Unexpected empty response from server.');
      }
    } catch {
      setMsg('Could not reach the server. Check your connection.');
    } finally {
      setBusy(false);
    }
  }

  const numericTraffic = w.traffic.map((v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  });
  const maxTraffic = Math.max(1, ...numericTraffic);

  return (
    <>
      <header>
        <h1>Where should your startup run?</h1>
        <p>
          Describe the workload. Get a service model, a deployment model and the
          monthly bill at ABES Cloud rates.
        </p>
      </header>

      <section>
        <div className="grid">
          {[
            ['name', 'Scenario name'],
            ['users', 'Users'],
            ['storage', 'Storage (GB)'],
            ['transfer', 'Data out (GB a month)'],
          ].map(([k, l]) => (
            <label key={k}>
              {l}
              <input
                type={k === 'name' ? 'text' : 'number'}
                min={k === 'name' ? undefined : '0'}
                maxLength={k === 'name' ? 100 : undefined}
                value={w[k]}
                onChange={(e) => up(k, e.target.value)}
              />
            </label>
          ))}
        </div>

        <div>
          {[
            ['osControl', 'Needs OS-level control'],
            ['onCampus', 'Data must stay on campus'],
            ['shared', 'Shared with other institutions'],
          ].map(([k, l]) => (
            <label className="check" key={k}>
              <input
                type="checkbox"
                checked={w[k]}
                onChange={(e) => up(k, e.target.checked)}
              />
              {l}
            </label>
          ))}
        </div>

        <h3>Requests per second, hour by hour</h3>
        <div>
          {Object.keys(TEMPLATES).map((t) => (
            <button
              type="button"
              className="ghost"
              key={t}
              onClick={() => up('traffic', [...TEMPLATES[t]])}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="hours">
          {w.traffic.map((v, i) => (
            <label key={i}>
              <i style={{ height: (numericTraffic[i] / maxTraffic) * 70 }} />
              <input
                aria-label={`Hour ${i}`}
                inputMode="numeric"
                value={v}
                onChange={(e) =>
                  up(
                    'traffic',
                    w.traffic.map((x, j) => (j === i ? e.target.value : x))
                  )
                }
              />
              {i}
            </label>
          ))}
        </div>

        <div className="actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => send('/api/estimate', false)}
          >
            {busy ? 'Calculating…' : 'Estimate costs'}
          </button>
          <button
            type="button"
            disabled={busy}
            className="ghost"
            onClick={() => send('/api/scenarios', true)}
          >
            Save scenario
          </button>
        </div>

        {msg && (
          <p role="alert" className="error">
            {msg}
          </p>
        )}
      </section>

      {r && <Results r={r} />}
    </>
  );
}
