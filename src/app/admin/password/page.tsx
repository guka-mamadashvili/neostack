import {requireAdministrator} from '@/auth/access';
import {adminLanguage} from '@/admin/locale';
import {AdminControls,PasswordForm} from '@/admin/client';
import {Brand} from '@/components/brand';

export default async function Password() {
  await requireAdministrator(undefined,true);
  const {labels,locale}=await adminLanguage();
  return <main className="admin-auth"><div className="login-card"><Brand/><div className="login-copy"><span>{labels.account}</span><h1>{locale==='ka'?'პაროლის შეცვლა':'Change your password'}</h1></div>
    <PasswordForm labels={labels} locale={locale}/></div><div className="admin-auth-controls"><AdminControls labels={labels} locale={locale}/></div></main>;
}
