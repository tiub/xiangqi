'use client';

import React from 'react';

export function MorningLightBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* 主光斑 - 左上 */}
      <div
        className="absolute -left-[20%] -top-[20%] h-[70vh] w-[70vh] rounded-full opacity-40 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #F5D0A9 0%, transparent 70%)' }}
      />
      {/* 副光斑 - 右下 */}
      <div
        className="absolute bottom-[10%] right-[-10%] h-[60vh] w-[60vh] rounded-full opacity-30 blur-[100px]"
        style={{ background: 'radial-gradient(circle, #E89B5C 0%, transparent 70%)' }}
      />
      {/* 微光点缀 - 中部偏左 */}
      <div
        className="absolute left-[30%] top-[40%] h-[30vh] w-[30vh] rounded-full opacity-20 blur-[80px]"
        style={{ background: 'radial-gradient(circle, #FFCBA4 0%, transparent 70%)' }}
      />
      {/* 微光点缀 - 右上 */}
      <div
        className="absolute right-[15%] top-[10%] h-[25vh] w-[25vh] rounded-full opacity-15 blur-[60px]"
        style={{ background: 'radial-gradient(circle, #FFE4C4 0%, transparent 70%)' }}
      />
      {/* 漂浮粒子 */}
      {Array.from({ length: 6 }).map((_, i) => (
        <span
          key={i}
          className="absolute inline-block rounded-full animate-float"
          style={{
            left: `${15 + i * 15}%`,
            top: `${20 + (i * 13) % 60}%`,
            width: 3 + (i % 3),
            height: 3 + (i % 3),
            backgroundColor: `rgba(232, 155, 92, ${0.15 + (i % 3) * 0.08})`,
            animationDelay: `${i * 0.8}s`,
            animationDuration: `${3 + i * 0.5}s`,
          }}
        />
      ))}
    </div>
  );
}

export function MidnightBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* 星星 */}
      {Array.from({ length: 32 }).map((_, i) => {
        const left = `${(i * 31) % 100}%`;
        const top = `${(i * 19) % 100}%`;
        const delay = (i * 0.6) % 5;
        const size = 1 + (i % 4);
        const isBright = i % 5 === 0;
        return (
          <span
            key={i}
            className="absolute inline-block rounded-full animate-twinkle"
            style={{
              left,
              top,
              width: size,
              height: size,
              backgroundColor: isBright
                ? 'rgba(200, 220, 255, 0.9)'
                : 'rgba(200, 220, 255, 0.5)',
              animationDelay: `${delay}s`,
              animationDuration: `${3 + (i % 4)}s`,
            }}
          />
        );
      })}
      {/* 月光渐变 */}
      <div
        className="absolute left-[60%] top-[5%] h-[40vh] w-[40vh] rounded-full opacity-12 blur-[100px]"
        style={{ background: 'radial-gradient(circle, #C9D1D9 0%, transparent 60%)' }}
      />
      {/* 星云 */}
      <div
        className="absolute left-1/2 top-1/3 h-[50vh] w-[50vh] -translate-x-1/2 rounded-full opacity-20 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #7BA3D8 0%, transparent 70%)' }}
      />
      {/* 微弱星云 */}
      <div
        className="absolute right-[20%] bottom-[20%] h-[35vh] w-[35vh] rounded-full opacity-10 blur-[90px]"
        style={{ background: 'radial-gradient(circle, #9B7ED8 0%, transparent 70%)' }}
      />
    </div>
  );
}

export function InkWashBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* 墨色晕染 */}
      <div
        className="absolute -right-[10%] top-[-10%] h-[80vh] w-[80vh] rounded-full opacity-[0.08] blur-[100px]"
        style={{ background: 'radial-gradient(circle, #2C2417 0%, transparent 70%)' }}
      />
      <div
        className="absolute -left-[10%] bottom-[-10%] h-[70vh] w-[70vh] rounded-full opacity-[0.06] blur-[90px]"
        style={{ background: 'radial-gradient(circle, #B33A3A 0%, transparent 70%)' }}
      />
      {/* 宣纸纹理 */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.03]" xmlns="http://www.w3.org/2000/svg">
        <filter id="ink-noise">
          <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#ink-noise)" />
      </svg>
      {/* 水墨笔触装饰 - SVG */}
      <svg
        className="absolute right-[5%] top-[15%] opacity-[0.04]"
        width="200"
        height="300"
        viewBox="0 0 200 300"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M100,10 Q120,50 90,100 Q60,150 110,200 Q140,250 100,290"
          stroke="#2C2417"
          strokeWidth="8"
          fill="none"
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d="M80,30 Q100,70 70,120 Q40,170 90,220 Q120,270 80,300"
          stroke="#B33A3A"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          opacity="0.3"
        />
      </svg>
      {/* 远山剪影 */}
      <svg
        className="absolute bottom-0 left-0 w-full opacity-[0.03]"
        height="120"
        viewBox="0 0 1200 120"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M0,120 L100,80 L200,95 L350,50 L500,85 L650,40 L800,70 L950,30 L1100,60 L1200,45 L1200,120 Z"
          fill="#2C2417"
          opacity="0.4"
        />
      </svg>
    </div>
  );
}
