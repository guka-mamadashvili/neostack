import type {MetadataRoute} from 'next';
import {canIndex,siteOrigin} from '@/content/metadata';

export default function robots():MetadataRoute.Robots {
  return {rules:{userAgent:'*',allow:canIndex()?'/':undefined,disallow:canIndex()?['/admin','/api/','/preview']:'/'},sitemap:siteOrigin()+'/sitemap.xml'};
}
