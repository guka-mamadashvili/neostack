import {toNextJsHandler} from 'better-auth/next-js';
import {getAuth} from '@/auth/config';

function handler(method:'GET'|'POST', request:Request) {
  const endpoint=new URL(request.url).pathname.slice('/api/auth'.length);
  const allowed=method==='GET' ? ['/get-session','/ok'] : ['/sign-in/email','/sign-out'];
  if (!allowed.includes(endpoint)) return Response.json({message:'Unavailable'},{status:404});
  try {return toNextJsHandler(getAuth())[method](request);} catch {
    return Response.json({message:'Authentication is temporarily unavailable'},{status:503});
  }
}
export const GET=(request:Request)=>handler('GET',request);
export const POST=(request:Request)=>handler('POST',request);
