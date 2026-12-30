import '../site.css';
import './admin.css';
import '@fontsource-variable/manrope';
import '@fontsource-variable/inter';
import '@fontsource-variable/noto-sans-georgian';
import '@fontsource/ibm-plex-mono/400.css';
import type {ReactNode} from 'react';
import {Providers} from '@/components/providers';
import {adminLanguage} from '@/admin/locale';

export const metadata={title:'NEOSTACK Administration',robots:{index:false,follow:false},icons:{icon:'/brand/symbol.svg'}};
export const dynamic='force-dynamic';
export default async function AdminLayout({children}: {children:ReactNode}) {
  const {locale}=await adminLanguage();
  return <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning><body><Providers>{children}</Providers></body></html>;
}
