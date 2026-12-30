import {cookies} from 'next/headers';
import {adminLabels,type AdminLocale} from './labels';

export async function adminLanguage(){
  const locale:AdminLocale=(await cookies()).get('admin-locale')?.value==='ka'?'ka':'en';
  return {locale,labels:adminLabels[locale]};
}
