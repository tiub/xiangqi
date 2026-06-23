'use client';

import React from 'react';

/**
 * 晨光 — 清新文艺风
 * 柔和的晨雾光斑 + 漂浮微粒 + 暖光晕染
 */
export function MorningLightBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* 主光斑 - 左上，模拟晨光透入 */}
      <div
        className="absolute -left-[15%] -top-[10%] h-[65vh] w-[65vh] rounded-full opacity-50 blur-[120px] animate-breathe"
        style={{ background: 'radial-gradient(circle, #FFE4C4 0%, transparent 70%)', animationDuration: '8s' }}
      />
      {/* 副光斑 - 右下，暖橙晕染 */}
      <div
        className="absolute bottom-[5%] right-[-5%] h-[55vh] w-[55vh] rounded-full opacity-35 blur-[100px] animate-breathe"
        style={{ background: 'radial-gradient(circle, #FFCBA4 0%, transparent 70%)', animationDuration: '10s', animationDelay: '1s' }}
      />
      {/* 微光 - 中部偏左，粉色暖意 */}
      <div
        className="absolute left-[25%] top-[45%] h-[35vh] w-[35vh] rounded-full opacity-25 blur-[80px] animate-breathe"
        style={{ background: 'radial-gradient(circle, #FFD7BA 0%, transparent 70%)', animationDuration: '12s', animationDelay: '2s' }}
      />
      {/* 漂浮微粒 - 像晨光中的尘埃 */}
      {Array.from({ length: 8 }).map((_, i) => (
        <span
          key={i}
          className="absolute rounded-full animate-float"
          style={{
            left: `${10 + i * 11}%`,
            top: `${15 + (i * 17) % 70}%`,
            width: 2 + (i % 3),
            height: 2 + (i % 3),
            backgroundColor: `rgba(212, 129, 58, ${0.12 + (i % 3) * 0.06})`,
            animationDelay: `${i * 0.9}s`,
            animationDuration: `${6 + i * 0.7}s`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * 深夜 — 赛博科技风
 * 网格线 + 扫描线 + 霓虹光晕 + 星点
 */
export function MidnightBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* 网格背景 */}
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0, 229, 255, 0.5) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 229, 255, 0.5) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
          animation: 'grid-pulse 4s ease-in-out infinite',
        }}
      />
      {/* 霓虹光晕 - 左上青色 */}
      <div
        className="absolute -left-[10%] -top-[10%] h-[60vh] w-[60vh] rounded-full opacity-25 blur-[100px] animate-breathe"
        style={{ background: 'radial-gradient(circle, #00E5FF 0%, transparent 70%)', animationDuration: '6s' }}
      />
      {/* 霓虹光晕 - 右下紫色 */}
      <div
        className="absolute bottom-[-5%] right-[-5%] h-[55vh] w-[55vh] rounded-full opacity-20 blur-[100px] animate-breathe"
        style={{ background: 'radial-gradient(circle, #B026FF 0%, transparent 70%)', animationDuration: '8s', animationDelay: '1.5s' }}
      />
      {/* 扫描线 */}
      <div
        className="absolute left-0 h-[2px] w-full opacity-30"
        style={{
          background: 'linear-gradient(90deg, transparent, #00E5FF, transparent)',
          animation: 'scan-line 8s linear infinite',
        }}
      />
      {/* 星点 */}
      {Array.from({ length: 24 }).map((_, i) => {
        const left = `${(i * 37) % 100}%`;
        const top = `${(i * 23) % 100}%`;
        const delay = (i * 0.5) % 4;
        const size = 1 + (i % 3);
        return (
          <span
            key={i}
            className="absolute rounded-full animate-twinkle"
            style={{
              left,
              top,
              width: size,
              height: size,
              backgroundColor: i % 4 === 0 ? 'rgba(0, 229, 255, 0.9)' : 'rgba(200, 220, 255, 0.6)',
              animationDelay: `${delay}s`,
              animationDuration: `${3 + (i % 3)}s`,
              boxShadow: i % 4 === 0 ? '0 0 4px rgba(0, 229, 255, 0.8)' : 'none',
            }}
          />
        );
      })}
    </div>
  );
}

/**
 * 水墨 — 东方古风
 * 墨迹晕染 + 宣纸纹理 + 远山剪影 + 朱砂点缀
 */
export function InkWashBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* 墨色晕染 - 右上 */}
      <div
        className="absolute -right-[10%] -top-[10%] h-[70vh] w-[70vh] rounded-full opacity-[0.06] blur-[100px] animate-breathe"
        style={{ background: 'radial-gradient(circle, #1A1612 0%, transparent 70%)', animationDuration: '10s' }}
      />
      {/* 朱砂晕染 - 左下 */}
      <div
        className="absolute -left-[10%] bottom-[-10%] h-[60vh] w-[60vh] rounded-full opacity-[0.05] blur-[90px] animate-breathe"
        style={{ background: 'radial-gradient(circle, #8B2C2C 0%, transparent 70%)', animationDuration: '12s', animationDelay: '2s' }}
      />
      {/* 宣纸纹理 */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.025]" xmlns="http://www.w3.org/2000/svg">
        <filter id="ink-noise">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="4" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#ink-noise)" />
      </svg>
      {/* 水墨笔触装饰 - 右上角 */}
      <svg
        className="absolute right-[8%] top-[12%] opacity-[0.05]"
        width="180"
        height="280"
        viewBox="0 0 180 280"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M90,10 Q110,50 80,100 Q50,150 100,200 Q130,250 90,280"
          stroke="#1A1612"
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M70,30 Q90,70 60,120 Q30,170 80,220 Q110,270 70,280"
          stroke="#8B2C2C"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          opacity="0.4"
        />
      </svg>
      {/* 远山剪影 - 底部 */}
      <svg
        className="absolute bottom-0 left-0 w-full opacity-[0.04]"
        height="140"
        viewBox="0 0 1200 140"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M0,140 L80,90 L180,110 L320,60 L460,95 L600,50 L740,80 L880,40 L1020,70 L1140,55 L1200,65 L1200,140 Z"
          fill="#1A1612"
          opacity="0.5"
        />
        <path
          d="M0,140 L120,110 L260,125 L400,95 L540,115 L680,90 L820,105 L960,85 L1100,100 L1200,95 L1200,140 Z"
          fill="#1A1612"
          opacity="0.3"
        />
      </svg>
      {/* 朱砂点 - 像印章 */}
      <div
        className="absolute right-[15%] top-[20%] h-[8px] w-[8px] rounded-full opacity-[0.15]"
        style={{ backgroundColor: '#8B2C2C' }}
      />
    </div>
  );
}

/**
 * 宫崎骏 — 治愈动漫风
 * 水彩云朵 + 暖阳光晕 + 草地绿意 + 柔和渐变
 */
export function GhibliBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* 天空渐变 - 上部 */}
      <div
        className="absolute inset-x-0 top-0 h-[60vh] opacity-40"
        style={{
          background: 'linear-gradient(180deg, rgba(135, 206, 235, 0.3) 0%, transparent 100%)',
        }}
      />
      {/* 暖阳光晕 - 右上 */}
      <div
        className="absolute right-[10%] top-[8%] h-[40vh] w-[40vh] rounded-full opacity-40 blur-[80px] animate-breathe"
        style={{ background: 'radial-gradient(circle, #FFE5B4 0%, transparent 70%)', animationDuration: '10s' }}
      />
      {/* 水彩云朵 1 */}
      <div
        className="absolute left-[10%] top-[15%] h-[20vh] w-[35vh] rounded-full opacity-30 blur-[40px] animate-cloud-drift"
        style={{ background: 'radial-gradient(ellipse, #FFFFFF 0%, transparent 70%)', animationDuration: '25s' }}
      />
      {/* 水彩云朵 2 */}
      <div
        className="absolute right-[20%] top-[25%] h-[18vh] w-[30vh] rounded-full opacity-25 blur-[40px] animate-cloud-drift"
        style={{ background: 'radial-gradient(ellipse, #FFFFFF 0%, transparent 70%)', animationDuration: '30s', animationDelay: '5s' }}
      />
      {/* 水彩云朵 3 */}
      <div
        className="absolute left-[40%] top-[8%] h-[16vh] w-[28vh] rounded-full opacity-20 blur-[40px] animate-cloud-drift"
        style={{ background: 'radial-gradient(ellipse, #FFFFFF 0%, transparent 70%)', animationDuration: '35s', animationDelay: '10s' }}
      />
      {/* 草地绿意 - 底部 */}
      <div
        className="absolute inset-x-0 bottom-0 h-[30vh] opacity-25"
        style={{
          background: 'linear-gradient(180deg, transparent 0%, rgba(124, 179, 66, 0.3) 100%)',
        }}
      />
      {/* 漂浮花瓣/光点 */}
      {Array.from({ length: 6 }).map((_, i) => (
        <span
          key={i}
          className="absolute rounded-full animate-float"
          style={{
            left: `${15 + i * 14}%`,
            top: `${20 + (i * 19) % 60}%`,
            width: 3 + (i % 2),
            height: 3 + (i % 2),
            backgroundColor: `rgba(255, 200, 120, ${0.2 + (i % 2) * 0.1})`,
            animationDelay: `${i * 1.2}s`,
            animationDuration: `${7 + i * 0.8}s`,
          }}
        />
      ))}
    </div>
  );
}
