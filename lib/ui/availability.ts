import { Profile } from '@/types';

export type Availability = Profile['availability_status'];

export const AVAILABILITY: Record<Availability, { label: string; hint: string; dot: string }> = {
  available: { label: 'Available', hint: 'Ready to chat', dot: 'bg-[#30A46C]' },
  in_meeting: { label: 'In a meeting', hint: 'Replies may be slow', dot: 'bg-gold' },
  do_not_disturb: { label: 'Do not disturb', hint: 'Focus time', dot: 'bg-[#E5484D]' },
  offline: { label: 'Away', hint: 'Not at work right now', dot: 'bg-[#8B93A1]' },
};

export const AVAILABILITY_ORDER: Availability[] = ['available', 'in_meeting', 'do_not_disturb', 'offline'];
