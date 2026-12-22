import { sqliteTable, text, integer, check, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const Guestbook = sqliteTable('Guestbook', {
    id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    message: text('message').notNull(),
    created_at: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (table) => [
    check('guestbook_name_max_length', sql`length(${table.name}) <= 50`),
    check('guestbook_message_max_length', sql`length(${table.message}) <= 300`),
]);

export const Inbox = sqliteTable('Inbox', {
    id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
    kind: text('kind', { enum: ['ask', 'guestbook', 'message'] }).notNull(),
    name: text('name').notNull(),
    message: text('message').notNull(),
    created_at: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
    status: text('status', { enum: ['pending', 'published', 'hidden', 'deleted'] }).notNull().default('pending'),
    published_at: integer('published_at', { mode: 'timestamp' }),
    reply: text('reply'),
    country_code: text('country_code'),
    ip_hash: text('ip_hash'),
    filtered: integer('filtered', { mode: 'boolean' }).notNull().default(false),
}, (table) => [
    check('inbox_name_max_length', sql`length(${table.name}) <= 50`),
    check('inbox_message_max_length', sql`length(${table.message}) <= 2000`),
]);

export const AdminLoginAttempts = sqliteTable('AdminLoginAttempts', {
    ip_hash: text('ip_hash').primaryKey(),
    hour: integer('hour').notNull(),
    fails: integer('fails').notNull().default(0),
});

export const BlockedIPs = sqliteTable('BlockedIPs', {
    ip_hash: text('ip_hash').primaryKey(),
    created_at: integer('created_at').notNull().default(sql`(unixepoch())`),
    source_entry_id: integer('source_entry_id'),
});

export const WordFilters = sqliteTable('WordFilters', {
    id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
    term: text('term').notNull(),
    created_at: integer('created_at').notNull().default(sql`(unixepoch())`),
}, (table) => [
    uniqueIndex('word_filters_term_unique').on(sql`${table.term} COLLATE NOCASE`),
]);