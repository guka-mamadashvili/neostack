import {betterAuth} from 'better-auth';
import {drizzleAdapter} from 'better-auth/adapters/drizzle';
import {nextCookies} from 'better-auth/next-js';
import {db} from '@/db';
import {account, authLimit, session, user, verification} from '@/db/schema';

function configure() {
  const secret=process.env.BETTER_AUTH_SECRET;
  const baseURL=process.env.BETTER_AUTH_URL || (process.env.VERCEL_URL ? 'https://'+process.env.VERCEL_URL : undefined);
  if (!secret || secret.length<32 || !baseURL) throw new Error('Better Auth requires a strong secret and application URL');
  return betterAuth({
    appName:'NEOSTACK',baseURL,secret,
    database:drizzleAdapter(db(),{provider:'pg',schema:{account,session,user,verification,rateLimit:authLimit},transaction:true}),
    emailAndPassword:{enabled:true,disableSignUp:true,minPasswordLength:12,maxPasswordLength:128},
    session:{expiresIn:8*60*60,updateAge:60*60},
    rateLimit:{enabled:true,storage:'database',window:60,max:80,customRules:{'/sign-in/email':{window:60,max:8}}},
    advanced:{useSecureCookies:new URL(baseURL).protocol==='https:',ipAddress:{ipAddressHeaders:process.env.VERCEL?['x-vercel-forwarded-for']:['x-forwarded-for']}},
    plugins:[nextCookies()],
  });
}
let auth:ReturnType<typeof configure> | undefined;
export const getAuth=()=>auth??=configure();
