import createMiddleware from 'next-intl/middleware';
import {NextRequest, NextResponse} from 'next/server';
import {isLocale, routing} from './i18n/routing';

const localize = createMiddleware(routing);
export default function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === '/') {
    const locale = request.cookies.get('NEXT_LOCALE')?.value;
    const url = request.nextUrl.clone();
    url.pathname = '/' + (isLocale(locale) ? locale : 'ka');
    return NextResponse.redirect(url);
  }
  return localize(request);
}

export const config = {matcher: ['/((?!api|admin|_next|_vercel|.*\\..*).*)']};
