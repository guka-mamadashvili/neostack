import {getRequestConfig} from 'next-intl/server';
import {isLocale} from './routing';
import {messages} from './messages';

export default getRequestConfig(async ({requestLocale}) => {
  const requested = await requestLocale;
  const locale = isLocale(requested) ? requested : 'ka';
  return {locale, messages: messages[locale], timeZone: 'Asia/Tbilisi'};
});
