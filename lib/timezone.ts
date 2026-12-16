/**
 * 5M BBOX Multi-City Remote Work Helpers
 * Handles UTC timestamp conversion to user local timezones (IST, GMT, EST, etc.)
 * Provides delivery status indicators (sent, delivered, read)
 */

export function formatUtcToLocal(
  utcIsoString: string,
  options?: {
    includeDate?: boolean;
    includeSeconds?: boolean;
    timezone?: string;
  }
): string {
  try {
    const date = new Date(utcIsoString);
    if (isNaN(date.getTime())) return 'Recently';

    const timeZone = options?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

    const timeFormatter = new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: options?.includeSeconds ? '2-digit' : undefined,
      hour12: true,
      timeZone,
    });

    const timeStr = timeFormatter.format(date);

    if (options?.includeDate) {
      const dateFormatter = new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone,
      });
      return `${dateFormatter.format(date)} at ${timeStr}`;
    }

    return timeStr;
  } catch {
    return 'Recently';
  }
}

export type DeliveryStatus = 'sent' | 'delivered' | 'read';

export interface DeliveryIndicator {
  status: DeliveryStatus;
  label: string;
  iconType: 'single_tick' | 'double_tick' | 'double_blue_tick';
}

export function getDeliveryIndicator(status: DeliveryStatus): DeliveryIndicator {
  switch (status) {
    case 'read':
      return { status: 'read', label: 'Read by participants', iconType: 'double_blue_tick' };
    case 'delivered':
      return { status: 'delivered', label: 'Delivered to devices', iconType: 'double_tick' };
    case 'sent':
    default:
      return { status: 'sent', label: 'Sent to 5M BBOX server', iconType: 'single_tick' };
  }
}

export function formatRelativeDay(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}
