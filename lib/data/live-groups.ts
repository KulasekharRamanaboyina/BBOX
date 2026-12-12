import { createClient } from '@/lib/supabase/client';
import type { GroupRole } from '@/types';

/**
 * Live mode: group changes go through database functions that check the
 * caller may make them (CEO, or a head of department who admins the group).
 */
async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await createClient().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const liveGroups = {
  create: (name: string, description: string, isPrivate: boolean, members: { userId: string; role: GroupRole }[]) =>
    call<string>('create_group', {
      p_name: name,
      p_description: description,
      p_is_private: isPrivate,
      p_members: members.map((m) => ({ user_id: m.userId, role: m.role })),
    }),
  update: (groupId: string, fields: { name?: string; description?: string; is_private?: boolean }) =>
    call<void>('update_group', {
      p_group: groupId,
      p_name: fields.name ?? null,
      p_description: fields.description ?? null,
      p_is_private: fields.is_private ?? null,
    }),
  addMembers: (groupId: string, userIds: string[], role: GroupRole = 'member') =>
    call<number>('add_group_members', { p_group: groupId, p_users: userIds, p_role: role }),
  setRole: (groupId: string, userId: string, role: GroupRole) =>
    call<void>('set_group_member_role', { p_group: groupId, p_user: userId, p_role: role }),
  remove: (groupId: string, userId: string) => call<void>('remove_group_member', { p_group: groupId, p_user: userId }),
};
