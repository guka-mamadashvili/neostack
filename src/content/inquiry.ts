import {z} from 'zod';
import {locales} from '@/i18n/routing';

export const inquiryInput=z.object({
  name:z.string().trim().min(2).max(120),company:z.string().trim().max(120),
  email:z.email().trim().max(254).transform(value=>value.toLowerCase()),
  phone:z.string().trim().max(45),service:z.string().trim().max(100), projectType:z.string().trim().max(120),
  message:z.string().trim().min(15).max(5000),privacy:z.literal(true),
  website:z.string().max(300),locale:z.enum(locales),
  source:z.string().regex(/^\/(ka|en|ru)(?:\/[a-z0-9/-]*)?$/).max(250),
});
