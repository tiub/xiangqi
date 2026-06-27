import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** 从对话内容中提取时间延迟（模拟真人节奏） */
export function getRealisticDelay(textLength: number): number {
  const baseDelay = 800;
  const perCharDelay = 30;
  const jitter = Math.random() * 500;
  return Math.min(baseDelay + textLength * perCharDelay + jitter, 4000);
}

/** 累积窗口延迟 — 模拟真人"看到消息后思考"的时间 */
export function getCoalesceDelay(textLength: number): number {
  const baseDelay = 1500;
  const perCharDelay = 5;
  const jitter = Math.random() * 1000;
  return Math.min(baseDelay + textLength * perCharDelay + jitter, 5000);
}
