const MAX_NAME_LEN = 100;
const MAX_NUMBER = 1e7;

function parseNonNegative(val, label, errors, { integer = false, max = MAX_NUMBER } = {}) {
  if (val === '' || val === null || val === undefined) {
    errors.push(`${label} is required.`);
    return 0;
  }
  const n = Number(val);
  if (!Number.isFinite(n)) {
    errors.push(`${label} must be a valid number.`);
    return 0;
  }
  if (n < 0) {
    errors.push(`${label} cannot be negative.`);
    return 0;
  }
  if (n > max) {
    errors.push(`${label} must be at most ${max.toLocaleString('en-IN')}.`);
    return 0;
  }
  if (integer && !Number.isInteger(n)) {
    errors.push(`${label} must be a whole number.`);
    return 0;
  }
  return n;
}

export function validateWorkload(body, { requireName = false } = {}) {
  const errors = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Request body must be a JSON object.'] };
  }

  let name = '';
  if (body.name !== undefined || requireName) {
    name = typeof body.name === 'string' ? body.name.trim() : '';
    if (requireName && !name) {
      errors.push('Scenario name is required.');
    }
    if (name.length > MAX_NAME_LEN) {
      errors.push(`Scenario name must be at most ${MAX_NAME_LEN} characters.`);
    }
  }

  const users = parseNonNegative(body.users, 'Users', errors, { integer: true, max: 1_000_000 });
  const storage = parseNonNegative(body.storage, 'Storage (GB)', errors, { max: 1_000_000 });
  const transfer = parseNonNegative(body.transfer, 'Data out (GB)', errors, { max: 1_000_000 });

  const osControl = Boolean(body.osControl);
  const onCampus = Boolean(body.onCampus);
  const shared = Boolean(body.shared);

  let traffic = [];
  if (!Array.isArray(body.traffic) || body.traffic.length !== 24) {
    errors.push('Traffic must contain exactly 24 hourly values (hours 0 to 23).');
  } else {
    traffic = body.traffic.map((v, i) =>
      parseNonNegative(v, `Hour ${i} RPS`, errors, { max: 100_000 })
    );
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    errors: [],
    data: {
      ...(name ? { name } : {}),
      users,
      storage,
      transfer,
      osControl,
      onCampus,
      shared,
      traffic,
    },
  };
}

export function isValidScenarioId(id) {
  return (
    typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  );
}
