import {expect,it,vi} from 'vitest';

vi.mock('@/db',()=>({db:()=>({transaction:async()=>{throw new Error('Unavailable database');}})}));
import {POST} from '@/app/api/inquiry/route';

it('returns a localized failure code when persistence fails',async()=>{
  vi.stubEnv('BETTER_AUTH_SECRET','unit-test-key');
  const report=vi.spyOn(console,'error').mockImplementation(()=>{});
  try{
    const result=await POST(new Request('http://localhost:3000/api/inquiry',{
      method:'POST',
      headers:{Origin:'http://localhost:3000','Content-Type':'application/json'},
      body:JSON.stringify({name:'QA Inquiry',company:'',email:'qa@example.test',phone:'',service:'',projectType:'',message:'Testing loss of database connectivity.',privacy:true,website:'',locale:'en',source:'/en/contact'}),
    }));
    expect(result.status).toBe(503);
    expect(await result.json()).toEqual({code:'unavailable'});
    expect(report).toHaveBeenCalledWith('Inquiry persistence failed');
  } finally {
    report.mockRestore();
    vi.unstubAllEnvs();
  }
});
