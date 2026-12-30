import {defineConfig} from 'drizzle-kit';
import {config} from 'dotenv';

config({path:'.env.local',quiet:true});
export default defineConfig({
  dialect:'postgresql', schema:'./src/db/schema.ts', out:'./drizzle',
  dbCredentials:{url:process.env.DIRECT_DATABASE_URL || ''},
  strict:true,
});
