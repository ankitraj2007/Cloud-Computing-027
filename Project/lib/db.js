import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';

let schemaReady = false;

export class DbNotConfiguredError extends Error {
  constructor() {
    super('Database is not configured. Set DATABASE_URL in your environment.');
    this.name = 'DbNotConfiguredError';
  }
}

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

export function getSql() {
  if (!hasDatabase()) {
    throw new DbNotConfiguredError();
  }
  return neon(process.env.DATABASE_URL);
}

export async function ensureSchema() {
  const sql = getSql();
  if (schemaReady) return sql;
  await sql`
    CREATE TABLE IF NOT EXISTS scenarios (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      input JSONB NOT NULL,
      result JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  schemaReady = true;
  return sql;
}

export async function checkDbHealth() {
  if (!hasDatabase()) return { status: 'not_configured' };
  const sql = getSql();
  await sql`SELECT 1`;
  return { status: 'connected' };
}

export async function createScenario({ name, input, result }) {
  const sql = await ensureSchema();
  const id = crypto.randomUUID();
  await sql`
    INSERT INTO scenarios (id, name, input, result)
    VALUES (${id}, ${name}, ${JSON.stringify(input)}::jsonb, ${JSON.stringify(result)}::jsonb)
  `;
  return { id };
}

export async function listScenarios(limit = 50) {
  const sql = await ensureSchema();
  const rows = await sql`
    SELECT id, name, input, result, created_at
    FROM scenarios
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    input: row.input,
    summary: {
      serviceModel: row.result?.recommendation?.serviceModel,
      deploymentModel: row.result?.recommendation?.deploymentModel,
      plan: row.result?.recommendation?.plan,
      monthlyCost: row.result?.recommendation?.monthlyCost,
      peakRps: row.result?.breakdown?.peakRps,
      shortfallHours: row.result?.elasticity?.shortfallHours ?? 0,
    },
  }));
}

export async function getScenarioById(id) {
  const sql = await ensureSchema();
  const rows = await sql`
    SELECT id, name, input, result, created_at
    FROM scenarios
    WHERE id = ${id}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    input: row.input,
    result: row.result,
  };
}
