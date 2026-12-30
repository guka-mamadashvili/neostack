import {mkdir,writeFile} from 'node:fs/promises';
import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,database} from '../src/db';
import {user} from '../src/db/schema';
import {createUser,temporaryPassword} from '../src/auth/provision';

async function main() {
  if (process.env.VERCEL_ENV==='production' || process.env.ALLOW_DEVELOPMENT_FIXTURES!=='true') {
    throw new Error('Local bootstrap requires an isolated development environment');
  }
  const email=z.email().parse(process.argv[2] || 'admin@neostack.test');
  const [existing]=await db().select({id:user.id}).from(user).where(eq(user.email,email)).limit(1);
  if (existing) {console.log('Development administrator already exists.');return;}
  const password=temporaryPassword();
  await mkdir('.local',{recursive:true,mode:0o700});
  await writeFile('.local/admin-credentials.txt',`Email: ${email}\nTemporary password: ${password}\n`,{flag:'wx',mode:0o600});
  try {await createUser({email,name:'NEOSTACK Administrator',role:'SUPER_ADMIN',password});}
  catch {throw new Error('Account creation failed. Verify the database configuration before removing the unused local credentials file.');}
  console.log('Development administrator created. Credentials stored in .local/admin-credentials.txt.');
}
main().catch(error=>{console.error(error instanceof Error?error.message:'Bootstrap failed');process.exitCode=1;}).finally(()=>{if(process.env.DATABASE_URL) return database().pool.end();});
