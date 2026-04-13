'use client';

import Link from 'next/link';
import {
  Bell, CheckCircle2, XCircle, AlertTriangle, MessageSquare,
  Calendar, Bot, Zap,
} from 'lucide-react';
import { getCharacterById, getCharacterMeta } from '@/lib/chat/character-routing';
import { timeAgo } from '@/lib/timeAgo';

interface NotificationData {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  actorId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string | Date;
}

interface InboxNotificationCardProps {
  notification: NotificationData;
  onMarkRead: (id: string) => void;
}

const TYPE_CONFIG: Record<string, { icon: typeof Bell; color: string; label: string }> = {
  TASK_COMPLETED: { icon: CheckCircle2, color: '#22C55E', label: 'Taak voltooid' },
  TASK_FAILED: { icon: XCircle, color: '#EF4444', label: 'Taak mislukt' },
  MENTION: { icon: MessageSquare, color: '#3BA7E0', label: 'Vermelding' },
  DUE_SOON: { icon: Calendar, color: '#F59E0B', label: 'Deadline' },
  AGENT_UPDATE: { icon: Bot, color: '#8B5CF6', label: 'Agent update' },
};

export function InboxNotificationCard({ notification, onMarkRead }: InboxNotificationCardProps) {
  const config = TYPE_CONFIG[notification.type] || {
    icon: Bell,
    color: '#94A3B8',
    label: notification.type.replace(/_/g, ' ').toLowerCase(),
  };
  const Icon = config.icon;

  const actorChar = notification.actorId ? getCharacterById(notification.actorId) : null;
  const actorMeta = actorChar ? getCharacterMeta(actorChar) : null;
  const accentColor = actorMeta?.colorDominant || config.color;
  const isUnread = !notification.read;

  const content = (
    <div
      className={`sf-angled-card sf-angled-card-sm group cursor-pointer ${!isUnread ? 'opacity-60' : ''}`}
      style={{ '--card-color': accentColor } as React.CSSProperties}
      onClick={() => isUnread && onMarkRead(notification.id)}
    >

      <div className="p-[1.25rem]">
        <div className="flex items-start gap-[1rem]">
          {/* ── FORTNITE DIAMOND AVATAR ── */}
          {actorMeta ? (
            <div
              className="sf-avatar-frame"
              style={{ '--avatar-color': accentColor } as React.CSSProperties}
            >
              <img src={actorMeta.image} alt={actorMeta.characterName} />
            </div>
          ) : (
            <div
              className="sf-avatar-frame"
              style={{ '--avatar-color': accentColor } as React.CSSProperties}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <Icon className="h-[1.5rem] w-[1.5rem]" style={{ color: accentColor }} />
              </div>
            </div>
          )}

          <div className="flex-1 min-w-0">
            {/* Type badge + unread dot */}
            <div className="flex items-center gap-[0.5rem] mb-[0.375rem]">
              <span
                className="inline-flex items-center gap-[0.25rem] px-[0.625rem] py-[0.25rem] rounded-[0.375rem] text-[0.6875rem] font-bold uppercase tracking-[0.06em]"
                style={{
                  background: `${accentColor}12`,
                  color: accentColor,
                }}
              >
                <Icon className="h-[0.75rem] w-[0.75rem]" />
                {config.label}
              </span>
              <span className="text-[0.75rem] text-[#94A3B8]">
                {timeAgo(notification.createdAt)}
              </span>
              {isUnread && (
                <span className="ml-auto relative flex h-[0.625rem] w-[0.625rem]">
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-50"
                    style={{ background: accentColor }}
                  />
                  <span
                    className="relative inline-flex h-full w-full rounded-full"
                    style={{ background: accentColor }}
                  />
                </span>
              )}
            </div>

            {/* Title — BIGGER */}
            <h3
              className="sf-heading text-[1rem] leading-snug line-clamp-2"
              style={{ color: isUnread ? '#0F172A' : '#94A3B8' }}
            >
              {notification.title}
            </h3>

            {/* Body */}
            {notification.body && (
              <p
                className="text-[0.875rem] mt-[0.25rem] line-clamp-3 leading-relaxed"
                style={{ color: isUnread ? '#64748B' : '#CBD5E1' }}
              >
                {notification.body}
              </p>
            )}

            {/* Actor */}
            {actorMeta && (
              <div className="flex items-center gap-[0.375rem] mt-[0.5rem]">
                <span className="text-[0.8125rem] text-[#94A3B8]">
                  Van{' '}
                  <span style={{ color: actorMeta.colorDominant }} className="font-semibold">
                    {actorMeta.characterName}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (notification.link) {
    return <Link href={notification.link} className="block no-underline">{content}</Link>;
  }
  return content;
}
