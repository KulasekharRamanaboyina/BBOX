import { expect, it } from 'vitest';
import type { Group, Topic } from '../types';
import { compareTopics, groupNavigation, needsAttention } from '../lib/topic-priority';

function topic(id: string, priority: Topic['priority'], overrides: Partial<Topic> = {}) {
  return { id, group_id: id, priority, status: 'open', last_activity_at: '2026-01-01', ...overrides } as Topic;
}

it('orders active priorities before resolved and closed work, breaking ties by pin then activity', () => {
  const topics = [
    topic('low', 'low'), topic('done', 'urgent', { status: 'resolved' }),
    topic('recent', 'high', { last_activity_at: '2026-02-01' }),
    topic('closed', 'normal', { status: 'closed' }), topic('old', 'high'),
    topic('normal', 'normal'), topic('pin', 'high', { is_pinned: true }),
    topic('request', 'urgent', { status: 'pending_approval' }),
  ];
  expect(topics.filter(needsAttention).map(t => t.id)).toEqual(['request']);
  expect(topics.sort(compareTopics).map(t => t.id)).toEqual([
    'request', 'pin', 'recent', 'old', 'normal', 'low', 'done', 'closed',
  ]);
});

it('uses the highest active priority per group and preserves the input order', () => {
  const groups = ['empty', 'one', 'two', 'closed'].map(id => ({ id, name: id } as Group));
  const rows = [topic('one', 'normal'), topic('two', 'low'), topic('urgent', 'urgent', { group_id: 'two' }),
    topic('closed', 'urgent', { status: 'closed' })];
  const read = (id: string) => rows.filter(t => t.group_id === id);
  const nav = groupNavigation(groups, read);
  expect(nav.groups.map(g => g.id)).toEqual(['two', 'one', 'closed', 'empty']);
  expect(nav.stats.two).toEqual({ open: 2, attention: 1, priority: 'urgent' });
  expect(groups[0].id).toBe('empty');
  const updated = groupNavigation(groups, read, [{ ...rows[2], status: 'resolved' }]);
  expect(updated.groups[0].id).toBe('one');
  expect(updated.stats.two.priority).toBe('low');
});
