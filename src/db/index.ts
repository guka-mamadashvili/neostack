import {drizzle} from 'drizzle-orm/node-postgres';
import {Pool} from 'pg';
import {attachDatabasePool} from '@vercel/functions';
import * as schema from './schema';

function connect() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required for database operations');
  const pool = new Pool({connectionString,max:6, idleTimeoutMillis:10000,connectionTimeoutMillis:10000,allowExitOnIdle:true});
  if (process.env.VERCEL) attachDatabasePool(pool);
  return {db:drizzle(pool,{schema}),pool};
}

const runtime = globalThis as typeof globalThis & {neostackDatabase?: ReturnType<typeof connect>};
export const database = () => (runtime.neostackDatabase ??= connect());
export const db = () => database().db;
