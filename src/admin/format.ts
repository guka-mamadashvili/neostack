export function csvCell(value:unknown) {
  const text=String(value ?? '');
  const safe=/^[\s\u0000-\u001f]*[=+\-@\t\r\n]/.test(text)?"'"+text:text;
  return '"'+safe.replace(/"/g,'""')+'"';
}
export const tbilisi=(date:Date,locale='en')=>new Intl.DateTimeFormat(locale,{timeZone:'Asia/Tbilisi',dateStyle:'medium',timeStyle:'short'}).format(date);
