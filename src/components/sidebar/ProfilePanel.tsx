'use client';

import React, { useEffect, useState } from 'react';
import { MessageCircle, Heart, Star, Palette, MessageSquare, Users, PenTool, AlertTriangle } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';
import type { ProfileData, EvolutionEntry, ContradictionLayer } from '@/types';

interface ProfilePanelProps {
  userId: string;
  onTalkAbout: () => void;
}

type LayerKey = Exclude<keyof ProfileData, 'contradictions'>;

type SectionSpec =
  | { key: LayerKey; label: string; icon: React.ReactNode; data: Record<string, unknown> | undefined }
  | { key: 'contradictions'; label: string; icon: React.ReactNode; data: ContradictionLayer[] | undefined };

const sectionIcons: Record<string, React.ReactNode> = {
  personality: <Heart size={16} />,
  values: <Star size={16} />,
  aesthetics: <Palette size={16} />,
  communication: <MessageSquare size={16} />,
  relationship: <Users size={16} />,
  expression: <PenTool size={16} />,
  contradictions: <AlertTriangle size={16} />,
};

export function ProfilePanel({ userId, onTalkAbout }: ProfilePanelProps) {
  const { theme } = useTheme();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [evolutionLog, setEvolutionLog] = useState<EvolutionEntry[]>([]);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/profile')
      .then(res => res.json())
      .then(data => {
        setProfile(data.profile);
        setEvolutionLog(data.evolutionLog ?? []);
      })
      .catch(console.error);
  }, [userId]);

  const sections: SectionSpec[] = [
    { key: 'personality', label: '性格特质', icon: sectionIcons.personality, data: profile?.personality as Record<string, unknown> | undefined },
    { key: 'values', label: '价值观', icon: sectionIcons.values, data: profile?.values as Record<string, unknown> | undefined },
    { key: 'aesthetics', label: '审美', icon: sectionIcons.aesthetics, data: profile?.aesthetics as Record<string, unknown> | undefined },
    { key: 'communication', label: '沟通', icon: sectionIcons.communication, data: profile?.communication as Record<string, unknown> | undefined },
    { key: 'relationship', label: '关系表现', icon: sectionIcons.relationship, data: profile?.relationship as Record<string, unknown> | undefined },
    { key: 'expression', label: '表达特征', icon: sectionIcons.expression, data: profile?.expression as Record<string, unknown> | undefined },
    { key: 'contradictions', label: '内心矛盾', icon: sectionIcons.contradictions, data: profile?.contradictions },
  ];

  const renderFieldValue = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'object' && value !== null) return JSON.stringify(value, null, 2);
    return String(value ?? '—');
  };

  const hasContent = (data: unknown): boolean => {
    if (!data) return false;
    if (Array.isArray(data)) return data.length > 0;
    if (typeof data === 'object') {
      return Object.values(data).some(v => v !== undefined && v !== null && v !== '');
    }
    return true;
  };

  return (
    <div>
      {!profile && (
        <div
          className="rounded-lg border p-6 text-center text-sm"
          style={{
            borderColor: theme.tokens.border,
            backgroundColor: theme.tokens.backgroundSecondary,
            color: theme.tokens.textMuted,
          }}
        >
          还没有画像数据，开始和AI聊天吧
        </div>
      )}

      {sections.map(section => {
        if (!hasContent(section.data) && section.key !== 'contradictions') return null;
        const isExpanded = expandedSection === section.key;

        return (
          <div key={section.key} className="mb-3">
            <button
              onClick={() => setExpandedSection(isExpanded ? null : section.key)}
              className="flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-[13px] font-medium transition-all duration-200"
              style={{
                backgroundColor: isExpanded ? theme.tokens.backgroundSecondary : theme.tokens.surface,
                borderColor: isExpanded ? theme.tokens.primary : theme.tokens.border,
                color: theme.tokens.text,
                fontFamily: 'var(--font-body)',
                boxShadow: isExpanded ? `0 2px 8px rgba(0,0,0,0.04)` : 'none',
              }}
            >
              <div className="flex items-center gap-2.5">
                <span style={{ color: isExpanded ? theme.tokens.primary : theme.tokens.textMuted }}>
                  {section.icon}
                </span>
                {section.label}
              </div>
              <span
                className="text-[11px] opacity-50"
                style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
              >
                ▶
              </span>
            </button>

            {isExpanded && (
              <div
                className="mt-2 rounded-lg border p-4 text-[12px] leading-relaxed animate-fade-in-up"
                style={{
                  borderColor: theme.tokens.borderSubtle,
                  backgroundColor: theme.tokens.surface,
                  color: theme.tokens.text,
                }}
              >
                {section.key === 'contradictions' ? (
                  hasContent(section.data) ? (
                    (section.data as ContradictionLayer[]).map((c, i) => (
                      <div
                        key={i}
                        className="mb-2 rounded-md p-3"
                        style={{
                          backgroundColor: theme.tokens.backgroundSecondary,
                          borderLeft: `3px solid ${theme.tokens.danger}`,
                        }}
                      >
                        <strong style={{ color: theme.tokens.primary }}>{c.area}</strong>
                        <p className="mt-1" style={{ color: theme.tokens.textMuted }}>{c.description}</p>
                        {c.confidence && (
                          <div className="mt-1.5 flex items-center gap-2">
                            <div
                              className="h-1 flex-1 rounded-full"
                              style={{ backgroundColor: theme.tokens.border }}
                            >
                              <div
                                className="h-1 rounded-full"
                                style={{
                                  width: `${Math.round(c.confidence * 100)}%`,
                                  backgroundColor: theme.tokens.primary,
                                  transition: 'width 0.5s ease',
                                }}
                              />
                            </div>
                            <span style={{ fontSize: '10px', color: theme.tokens.textMuted }}>
                              {Math.round(c.confidence * 100)}%
                            </span>
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <span style={{ color: theme.tokens.textMuted }}>暂无</span>
                  )
                ) : (
                  Object.entries(section.data as Record<string, unknown>).map(([key, value]) => (
                    value !== undefined && value !== null && value !== '' ? (
                      <div key={key} className="mb-2 flex gap-2">
                        <span style={{ color: theme.tokens.textMuted, minWidth: '5em', flexShrink: 0 }}>{key}:</span>
                        <span>{renderFieldValue(value)}</span>
                      </div>
                    ) : null
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* 演化日志 - 时间线样式 */}
      {evolutionLog.length > 0 && (
        <div className="mt-6 border-t pt-4" style={{ borderColor: theme.tokens.border }}>
          <div className="mb-3 text-xs font-semibold" style={{ color: theme.tokens.textMuted, letterSpacing: '0.05em' }}>
            最近变化
          </div>
          <div className="relative ml-2">
            {/* 时间线竖线 */}
            <div
              className="absolute left-0 top-2 bottom-2 w-px"
              style={{ backgroundColor: theme.tokens.border }}
            />
            {evolutionLog.slice(-5).reverse().map((entry, i) => (
              <div
                key={i}
                className="relative mb-3 pl-5"
              >
                {/* 时间线圆点 */}
                <div
                  className="absolute left-[-3px] top-1.5 h-[7px] w-[7px] rounded-full"
                  style={{
                    backgroundColor: entry.changeType === 'contradiction_found'
                      ? theme.tokens.danger
                      : entry.changeType === 'add'
                        ? theme.tokens.success
                        : theme.tokens.primary,
                  }}
                />
                <div
                  className="text-[11px] leading-relaxed"
                  style={{ color: theme.tokens.textMuted }}
                >
                  {entry.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={onTalkAbout}
        className="mt-6 flex w-full items-center justify-center gap-2 py-3 text-[13px] font-medium transition-all duration-200"
        style={{
          backgroundColor: theme.tokens.primaryMuted,
          border: `1px solid ${theme.tokens.primary}`,
          borderRadius: 'var(--radius-md)',
          color: theme.tokens.primary,
          fontFamily: 'var(--font-body)',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = theme.tokens.primary;
          e.currentTarget.style.color = theme.tokens.textInverse;
          e.currentTarget.style.transform = 'translateY(-1px)';
          e.currentTarget.style.boxShadow = `0 4px 12px rgba(0,0,0,0.1)`;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = theme.tokens.primaryMuted;
          e.currentTarget.style.color = theme.tokens.primary;
          e.currentTarget.style.transform = 'none';
          e.currentTarget.style.boxShadow = 'none';
        }}
      >
        <MessageCircle size={14} />
        和AI聊聊画像
      </button>
    </div>
  );
}
