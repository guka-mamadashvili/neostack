import {bigint, boolean, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid} from 'drizzle-orm/pg-core';

export const role = pgEnum('admin_role', ['SUPER_ADMIN','EDITOR','MANAGER']);
export const language = pgEnum('locale', ['ka','en','ru']);
export const contentKind = pgEnum('content_kind',['services','projects','industries','partners','team','homepage','pages','navigation','seo','settings','social','faqs']);
export const inquiryState = pgEnum('inquiry_state',['new','in_progress','contacted','completed','archived','spam']);
const created = () => timestamp('created_at',{withTimezone:true}).defaultNow().notNull();
const updated = () => timestamp('updated_at',{withTimezone:true}).defaultNow().notNull();

export const user = pgTable('users',{
  id:text().primaryKey(), name:text().notNull(), email:text().notNull().unique(), emailVerified:boolean('email_verified').default(false).notNull(),
  image:text(), createdAt:created(), updatedAt:updated(), role:role().default('EDITOR').notNull(),
  active:boolean().default(true).notNull(), mustChangePassword:boolean('must_change_password').default(true).notNull(),
});
export const session = pgTable('sessions',{
  id:text().primaryKey(), token:text().notNull().unique(), expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(),
  createdAt:created(), updatedAt:updated(), ipAddress:text('ip_address'), userAgent:text('user_agent'),
  userId:text('user_id').notNull().references(()=>user.id,{onDelete:'cascade'}),
},t=>[index().on(t.userId)]);
export const account = pgTable('accounts',{
  id:text().primaryKey(), accountId:text('account_id').notNull(), providerId:text('provider_id').notNull(),
  userId:text('user_id').notNull().references(()=>user.id,{onDelete:'cascade'}),
  accessToken:text('access_token'), refreshToken:text('refresh_token'), idToken:text('id_token'), scope:text(), password:text(),
  accessTokenExpiresAt:timestamp('access_token_expires_at',{withTimezone:true}),
  refreshTokenExpiresAt:timestamp('refresh_token_expires_at',{withTimezone:true}), createdAt:created(), updatedAt:updated(),
},t=>[index().on(t.userId),uniqueIndex().on(t.providerId,t.accountId)]);
export const verification = pgTable('verifications',{
  id:text().primaryKey(), identifier:text().notNull(), value:text().notNull(),
  expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(), createdAt:created(), updatedAt:updated(),
},t=>[index().on(t.identifier)]);
export const authLimit = pgTable('auth_rate_limits',{id:text().primaryKey(),key:text().notNull().unique(),count:integer().notNull(),lastRequest:bigint('last_request',{mode:'number'}).notNull()});

export const content = pgTable('content',{
  id:uuid().defaultRandom().primaryKey(), kind:contentKind().notNull(), slug:text().notNull(), category:text(), client:text(), confidential:boolean().default(false).notNull(),
  year:integer(), url:text(), visual:text(), published:boolean().default(false).notNull(), featured:boolean().default(false).notNull(),
  sort:integer().default(0).notNull(), createdAt:created(), updatedAt:updated(),
},t=>[uniqueIndex().on(t.kind,t.slug),index().on(t.kind,t.published,t.sort)]);
export const translation = pgTable('content_translations',{
  contentId:uuid('content_id').notNull().references(()=>content.id,{onDelete:'cascade'}),
  locale:language().notNull(), title:text().notNull(), summary:text().notNull(), body:text().notNull(),
  location:text(), challenge:text(), solution:text(), results:text(), features:text(), technologies:text(), seoTitle:text('seo_title'), seoDescription:text('seo_description'),
  createdAt:created(), updatedAt:updated(),
},t=>[primaryKey({columns:[t.contentId,t.locale]})]);
export const relation = pgTable('content_relationships',{
  sourceId:uuid('source_id').notNull().references(()=>content.id,{onDelete:'cascade'}),
  targetId:uuid('target_id').notNull().references(()=>content.id,{onDelete:'cascade'}),
},t=>[primaryKey({columns:[t.sourceId,t.targetId]}),index().on(t.targetId)]);

export const media = pgTable('media',{
  id:uuid().defaultRandom().primaryKey(), objectKey:text('object_key').notNull().unique(), mime:text().notNull(), filename:text().notNull(),
  size:integer().notNull(), width:integer(), height:integer(), status:text().default('pending').notNull(), createdAt:created(),
},t=>[index().on(t.status,t.createdAt)]);
export const mediaTranslation = pgTable('media_translations',{
  mediaId:uuid('media_id').notNull().references(()=>media.id,{onDelete:'cascade'}), locale:language().notNull(), alt:text().notNull(),
},t=>[primaryKey({columns:[t.mediaId,t.locale]})]);
export const contentMedia = pgTable('content_media',{
  contentId:uuid('content_id').notNull().references(()=>content.id,{onDelete:'cascade'}),
  mediaId:uuid('media_id').notNull().references(()=>media.id,{onDelete:'restrict'}), sort:integer().notNull(),
},t=>[primaryKey({columns:[t.contentId,t.mediaId]}),index().on(t.mediaId)]);

export const inquiry = pgTable('inquiries',{
  id:uuid().defaultRandom().primaryKey(), name:text().notNull(), company:text(), email:text().notNull(), phone:text(), service:text(),
  projectType:text('project_type'), message:text().notNull(), locale:language().notNull(), source:text().notNull(), dedupe:text().notNull(),
  status:inquiryState().default('new').notNull(), read:boolean().default(false).notNull(),
  assigneeId:text('assignee_id').references(()=>user.id,{onDelete:'set null'}), createdAt:created(), updatedAt:updated(),
},t=>[uniqueIndex().on(t.dedupe),index().on(t.status,t.createdAt),index().on(t.read)]);
export const inquiryNote = pgTable('inquiry_notes',{
  id:uuid().defaultRandom().primaryKey(), inquiryId:uuid('inquiry_id').notNull().references(()=>inquiry.id,{onDelete:'cascade'}),
  authorId:text('author_id').references(()=>user.id,{onDelete:'set null'}), body:text().notNull(), createdAt:created(),
},t=>[index().on(t.inquiryId,t.createdAt)]);
export const activity = pgTable('activity_logs',{
  id:uuid().defaultRandom().primaryKey(), actorId:text('actor_id').references(()=>user.id,{onDelete:'set null'}),
  action:text().notNull(), resource:text().notNull(), createdAt:created(),
},t=>[index().on(t.createdAt)]);
export const rateLimit = pgTable('rate_limits',{
  key:text().primaryKey(), count:integer().default(1).notNull(), expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(),
},t=>[index().on(t.expiresAt)]);
