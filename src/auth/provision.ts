import {randomBytes,randomUUID} from 'node:crypto';
import {hashPassword} from 'better-auth/crypto';
import {db} from '@/db';
import {account,user} from '@/db/schema';
import type {Role} from './access';

export function temporaryPassword() {return randomBytes(27).toString('base64url');}

export async function createUser(input:{name:string;email:string;role:Role;password:string}) {
  const id=randomUUID();
  const password=await hashPassword(input.password);
  await db().transaction(async tx=>{
    await tx.insert(user).values({id,name:input.name,email:input.email.toLowerCase(),role:input.role,mustChangePassword:true,emailVerified:true});
    await tx.insert(account).values({id:randomUUID(),accountId:id,providerId:'credential',userId:id,password});
  });
  return id;
}
