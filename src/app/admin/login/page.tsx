import Link from 'next/link';
import {redirect} from 'next/navigation';
import {administrator} from '@/auth/access';
import {adminLanguage} from '@/admin/locale';
import {AdminControls,LoginForm} from '@/admin/client';
import {Brand} from '@/components/brand';

export default async function Login() {
  const initial=await administrator();
  if(initial)redirect(initial.mustChangePassword?'/admin/password':'/admin');
  const {labels,locale}=await adminLanguage();
  return <main className="admin-auth"><div className="login-card">
    <Link href="/"><Brand/></Link><div className="login-copy"><span>{labels.brand}</span><h1>{labels.login}</h1></div>
    <LoginForm labels={labels}/><Link className="login-return" href="/">{labels.viewSite}</Link>
  </div><div className="admin-auth-controls"><AdminControls labels={labels} locale={locale} signedIn={false}/></div></main>;
}
