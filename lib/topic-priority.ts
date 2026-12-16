import type { Group, PriorityLevel, Topic } from '../types';

const priority: Record<PriorityLevel, number> = { urgent: 4, high: 3, normal: 2, low: 1 };

export function activeTopic(topic: Topic) {
  return topic.status !== 'resolved' && topic.status !== 'closed';
}

export function compareTopics(a: Topic, b: Topic) {
  const activity = (t: Topic) => Date.parse(t.last_activity_at || t.latest_message_at || t.created_at) || 0;
  return Number(activeTopic(b)) - Number(activeTopic(a))
    || (priority[b.priority] ?? priority.normal) - (priority[a.priority] ?? priority.normal)
    || Number(!!b.is_pinned) - Number(!!a.is_pinned)
    || activity(b) - activity(a);
}

export function needsAttention(t: Topic) {
  return activeTopic(t) && (t.status === 'pending_approval' || t.priority === 'urgent');
}

export function groupNavigation(groups: Group[], readTopics: (id: string) => Topic[], current: Topic[] = []) {
  const stats: Record<string, { open: number; attention: number; priority?: PriorityLevel }> = {};
  const currentByGroup = new Map<string, Topic[]>();
  for (const topic of current) {
    const list = currentByGroup.get(topic.group_id) ?? [];
    list.push(topic);
    currentByGroup.set(topic.group_id, list);
  }
  const ranked = groups.map(group => {
    let stored: Topic[];
    try {
      stored = readTopics(group.id);
    } catch {
      return { group, top: undefined };
    }
    // Include local status changes and newly created topics without losing filtered-out siblings.
    const byId = new Map(stored.map(t => [t.id, t]));
    for (const t of currentByGroup.get(group.id) ?? []) byId.set(t.id, t);
    const active = Array.from(byId.values()).filter(activeTopic);
    const top = active.reduce<Topic | undefined>((best, t) =>
      !best || compareTopics(t, best) < 0 ? t : best, undefined);
    stats[group.id] = { open: active.length, attention: active.filter(needsAttention).length, priority: top?.priority };
    return { group, top };
  });
  ranked.sort((a, b) => (a.top && b.top ? compareTopics(a.top, b.top) : Number(!!b.top) - Number(!!a.top))
    || a.group.name.localeCompare(b.group.name));
  return { groups: ranked.map(entry => entry.group), stats };
}
