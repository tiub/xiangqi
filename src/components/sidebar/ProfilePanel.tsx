'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Star, Palette, MessageSquare, Users, PenTool, AlertTriangle, MessageCircle, ChevronRight } from 'lucide-react';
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
  personality: <Heart size={15} />,
  values: <Star size={15} />,
  aesthetics: <Palette size={15} />,
  communication: <MessageSquare size={15} />,
  relationship: <Users size={15} />,
  expression: <PenTool size={15} />,
  contradictions: <AlertTriangle size={15} />,
};

const sectionLabels: Record<string, string> = {
  personality: '性格特质',
  values: '价值观',
  aesthetics: '审美',
  communication: '沟通',
  relationship: '关系表现',
  expression: '表达特征',
  contradictions: '内心矛盾',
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
    { key: 'personality', label: sectionLabels.personality, icon: sectionIcons.personality, data: profile?.personality as Record<string, unknown> | undefined },
    { key: 'values', label: sectionLabels.values, icon: sectionIcons.values, data: profile?.values as Record<string, unknown> | undefined },
    { key: 'aesthetics', label: sectionLabels.aesthetics, icon: sectionIcons.aesthetics, data: profile?.aesthetics as Record<string, unknown> | undefined },
    { key: 'communication', label: sectionLabels.communication, icon: sectionIcons.communication, data: profile?.communication as Record<string, unknown> | undefined },
    { key: 'relationship', label: sectionLabels.relationship, icon: sectionIcons.relationship, data: profile?.relationship as Record<string, unknown> | undefined },
    { key: 'expression', label: sectionLabels.expression, icon: sectionIcons.expression, data: profile?.expression as Record<string, unknown> | undefined },
    { key: 'contradictions', label: sectionLabels.contradictions, icon: sectionIcons.contradictions, data: profile?.contradictions },
  ];

  const renderFieldValue = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.join('、');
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

  const fieldLabels: Record<string, string> = {
    openness: '开放性',
    conscientiousness: '尽责性',
    extraversion: '外向性',
    agreeableness: '宜人性',
    emotionalStability: '情绪稳定性',
    attachmentStyle: '依恋倾向',
    notes: '备注',
    coreValues: '核心价值观',
    priorities: '优先级',
    moralIntuition: '道德直觉',
    worldviewAssumptions: '世界观',
    sensoryPreferences: '感官偏好',
    aestheticCategories: '审美范畴',
    experienceMode: '体验模式',
    culturalAesthetic: '文化审美',
    loveLanguages: '爱的语言',
    conflictStyle: '冲突风格',
    socialEnergySource: '社交充电',
    socialEnergyDrain: '社交消耗',
    strangerPresentation: '陌生人前',
    acquaintancePresentation: '初识者前',
    friendPresentation: '朋友前',
    closeFriendPresentation: '至交前',
    languageHabits: '语言习惯',
    humorStyle: '幽默风格',
    emotionalExpression: '情绪表达',
    silenceMeaning: '沉默含义',
  };

  const renderFieldLabel = (key: string): string => fieldLabels[key] || key;

  return (
    <div>
      {!profile && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center gap-4 py-16 text-center"
        >
          <div className="relative flex items-center justify-center" style={{ width: '56px', height: '56px' }}>
            <div
              className="absolute inset-0 rounded-full"
              style={{
                backgroundColor: theme.tokens.primaryMuted,
                animation: 'breathe 4s ease-in-out infinite',
              }}
            />
            <span className="relative text-xl" style={{ color: theme.tokens.primary, opacity: 0.7 }}>✦</span>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <span className="text-[14px]" style={{ color: theme.tokens.textMuted }}>
              还没有画像数据
            </span>
            <span className="text-[12px]" style={{ color: theme.tokens.textMuted, opacity: 0.6 }}>
              开始和 AI 聊天，让它了解你
            </span>
          </div>
        </motion.div>
      )}

      {sections.map((section, idx) => {
        if (!hasContent(section.data) && section.key !== 'contradictions') return null;
        const isExpanded = expandedSection === section.key;

        return (
          <motion.div
            key={section.key}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: idx * 0.05, ease: theme.motion.easing.entrance }}
            className="mb-2.5"
          >
            <button
              onClick={() => setExpandedSection(isExpanded ? null : section.key)}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-all duration-200"
              style={{
                backgroundColor: isExpanded ? theme.tokens.surface : theme.tokens.surfaceOverlay,
                border: `1px solid ${isExpanded ? theme.tokens.primary : theme.tokens.border}`,
                borderRadius: 'var(--radius-md)',
                color: theme.tokens.text,
                fontFamily: 'var(--font-body)',
                boxShadow: isExpanded ? theme.shadows.sm : 'none',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: isExpanded ? theme.tokens.primaryMuted : theme.tokens.backgroundSecondary,
                    color: isExpanded ? theme.tokens.primary : theme.tokens.textMuted,
                    transition: 'all 0.2s ease',
                  }}
                >
                  {section.icon}
                </span>
                <span className="text-[14px] font-medium">{section.label}</span>
              </div>
              <ChevronRight
                size={14}
                style={{
                  color: theme.tokens.textMuted,
                  transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                  transition: 'transform 0.25s ease',
                }}
              />
            </button>

            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: theme.motion.easing.entrance }}
                  className="overflow-hidden"
                >
                  <div
                    className="mt-2 px-4 py-4 text-[13px]"
                    style={{
                      backgroundColor: theme.tokens.surface,
                      border: `1px solid ${theme.tokens.borderSubtle}`,
                      borderRadius: 'var(--radius-md)',
                      color: theme.tokens.text,
                      lineHeight: 1.7,
                    }}
                  >
                    {section.key === 'contradictions' ? (
                      hasContent(section.data) ? (
                        <div className="flex flex-col gap-2.5">
                          {(section.data as ContradictionLayer[]).map((c, i) => (
                            <div
                              key={i}
                              className="px-3 py-2.5"
                              style={{
                                backgroundColor: theme.tokens.backgroundSecondary,
                                borderLeft: `2px solid ${theme.tokens.danger}`,
                                borderRadius: 'var(--radius-sm)',
                              }}
                            >
                              <div className="mb-1 text-[13px] font-medium" style={{ color: theme.tokens.text }}>
                                {c.area}
                              </div>
                              <p className="text-[12px]" style={{ color: theme.tokens.textMuted }}>{c.description}</p>
                              {c.confidence !== undefined && (
                                <div className="mt-2 flex items-center gap-2">
                                  <div
                                    className="h-1 flex-1 rounded-full overflow-hidden"
                                    style={{ backgroundColor: theme.tokens.border }}
                                  >
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: `${Math.round(c.confidence * 100)}%` }}
                                      transition={{ duration: 0.6, ease: 'easeOut' }}
                                      className="h-1 rounded-full"
                                      style={{ backgroundColor: theme.tokens.primary }}
                                    />
                                  </div>
                                  <span className="text-[10px]" style={{ color: theme.tokens.textMuted }}>
                                    {Math.round(c.confidence * 100)}%
                                  </span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: theme.tokens.textMuted }}>暂无</span>
                      )
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        {Object.entries(section.data as Record<string, unknown>).map(([key, value]) => (
                          value !== undefined && value !== null && value !== '' ? (
                            <div key={key} className="flex gap-3">
                              <span
                                className="text-[12px] flex-shrink-0"
                                style={{
                                  color: theme.tokens.textMuted,
                                  minWidth: '5em',
                                  letterSpacing: '0.02em',
                                }}
                              >
                                {renderFieldLabel(key)}
                              </span>
                              <span className="text-[13px] flex-1" style={{ color: theme.tokens.text }}>
                                {renderFieldValue(value)}
                              </span>
                            </div>
                          ) : null
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}

      {/* 演化日志 — 时间线 */}
      {evolutionLog.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-8 pt-6"
          style={{ borderTop: `1px solid ${theme.tokens.border}` }}
        >
          <div
            className="mb-4 text-[11px] font-semibold uppercase"
            style={{
              color: theme.tokens.textMuted,
              letterSpacing: '0.1em',
            }}
          >
            最近变化
          </div>
          <div className="relative ml-1.5">
            <div
              className="absolute left-0 top-2 bottom-2 w-px"
              style={{ backgroundColor: theme.tokens.border }}
            />
            {evolutionLog.slice(-5).reverse().map((entry, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.08 }}
                className="relative mb-3.5 pl-5"
              >
                <div
                  className="absolute left-[-3.5px] top-1.5 h-[7px] w-[7px] rounded-full"
                  style={{
                    backgroundColor: entry.changeType === 'contradiction_found'
                      ? theme.tokens.danger
                      : entry.changeType === 'add'
                        ? theme.tokens.success
                        : theme.tokens.primary,
                    boxShadow: `0 0 0 2px ${theme.tokens.background}`,
                  }}
                />
                <div
                  className="text-[12px]"
                  style={{
                    color: theme.tokens.textMuted,
                    lineHeight: 1.6,
                  }}
                >
                  {entry.description}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        onClick={onTalkAbout}
        className="mt-8 flex w-full items-center justify-center gap-2 py-3 text-[13px] font-medium transition-all duration-200"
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
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = theme.tokens.primaryMuted;
          e.currentTarget.style.color = theme.tokens.primary;
        }}
      >
        <MessageCircle size={14} />
        和 AI 聊聊画像
      </motion.button>
    </div>
  );
}
