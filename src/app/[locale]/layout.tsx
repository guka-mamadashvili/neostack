import '../site.css';
import '@fontsource-variable/manrope';
import '@fontsource-variable/inter';
import '@fontsource-variable/noto-sans-georgian';
import '@fontsource/ibm-plex-mono/400.css';
import type {ReactNode} from 'react';
import {notFound} from 'next/navigation';
import {setRequestLocale} from 'next-intl/server';
import {NextIntlClientProvider} from 'next-intl';
import {isLocale} from '@/i18n/routing';
import {messages} from '@/i18n/messages';
import {Providers} from '@/components/providers';
import {SiteHeader} from '@/components/site-controls';
import {Footer} from '@/components/site';
import {entries} from '@/content/queries';

export const metadata = {icons:{icon:'/brand/symbol.svg',apple:'/brand/apple-touch-icon.png'}};

export default async function LocalizedLayout({children,params}: {children:ReactNode;params:Promise<{locale:string}>}) {
  const {locale} = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const {nav} = messages[locale];
  const records=await entries('navigation',locale,{limit:10});
  const navigation=records.filter(item=>item.url).map(item=>{
    const url=item.url!;
    const href=url.startsWith('/')?`/${locale}${url.replace(/^\/(ka|en|ru)(?=\/|$)/,'')}`:url;
    return {href,label:item.title};
  });
  return <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning><body>
    <NextIntlClientProvider messages={messages[locale]} locale={locale}>
      <Providers>
        <a className="skip-link" href="#main-content">{nav.skip}</a>
        <SiteHeader labels={nav} locale={locale} navigation={navigation}/>
        <main id="main-content">{children}</main>
        <Footer locale={locale} navigation={navigation}/>
      </Providers>
    </NextIntlClientProvider>
  </body></html>;
}
