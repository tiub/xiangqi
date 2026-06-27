import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import * as schema from './schema';

const client = createClient({
  url: process.env.DATABASE_URL || 'file:xiangqi.db',
});

// ===== 系统预设表情包（owner_user_id = NULL 全局共享）=====
// 用 Unicode emoji 作为 src，渲染为大字号字符即可，无图片资源依赖。
// 每个 sticker 必须有清晰 label/description/tags —— AI tool 搜索时靠这些字段做语义匹配。
interface PresetStickerSeed {
  id: string;
  label: string;
  description: string;
  tags: string[];
  src: string; // 单个 emoji 字符
  sortOrder: number;
}

const PRESET_STICKERS: PresetStickerSeed[] = [
  { id: 'preset-wave',     label: '打招呼', description: '挥手示意，初次见面或寒暄', tags: ['打招呼', '你好', '寒暄', '招呼', 'wave', 'hello'], src: '👋', sortOrder: 1 },
  { id: 'preset-smile',    label: '微笑',   description: '嘴角上扬，温和友好的微笑', tags: ['微笑', '开心', '友好', '温和', 'smile', 'happy'], src: '😊', sortOrder: 2 },
  { id: 'preset-grin',     label: '大笑',   description: '哈哈大笑，开心到不行', tags: ['大笑', '哈哈', '开心', '爆笑', 'laugh'], src: '😂', sortOrder: 3 },
  { id: 'preset-rofl',     label: '笑死',   description: '笑到不行，眼泪都出来了', tags: ['笑死', '爆笑', '笑哭', 'rofl'], src: '🤣', sortOrder: 4 },
  { id: 'preset-chuckle',  label: '偷笑',   description: '悄悄地笑，有点得意', tags: ['偷笑', '得意', '暗喜', 'chuckle'], src: '🤭', sortOrder: 5 },
  { id: 'preset-wink',     label: '眨眼',   description: '俏皮地眨一只眼，调皮或暗示', tags: ['眨眼', '调皮', '暗示', '俏皮', 'wink'], src: '😉', sortOrder: 6 },
  { id: 'preset-shy',      label: '害羞',   description: '脸颊泛红，害羞地笑', tags: ['害羞', '脸红', '不好意思', 'shy'], src: '☺️', sortOrder: 7 },
  { id: 'preset-heart',    label: '心动',   description: '红心，表达喜欢或爱意', tags: ['喜欢', '爱', '心动', '红心', 'heart', 'love'], src: '❤️', sortOrder: 8 },
  { id: 'preset-hands-heart', label: '比心', description: '双手比心，送出爱意', tags: ['比心', '爱', '喜欢', '比心心', 'hands-heart'], src: '🫶', sortOrder: 9 },
  { id: 'preset-hug',      label: '抱抱',   description: '张开双手想抱抱对方，安慰或亲近', tags: ['抱抱', '拥抱', '安慰', 'hug'], src: '🤗', sortOrder: 10 },
  { id: 'preset-thumbs',   label: '赞',     description: '竖起大拇指，肯定或赞同', tags: ['赞', '好的', '赞同', '可以', 'thumbs', 'ok'], src: '👍', sortOrder: 11 },
  { id: 'preset-clap',     label: '鼓掌',   description: '鼓掌叫好，赞同或庆祝', tags: ['鼓掌', '叫好', '赞同', '庆祝', 'clap'], src: '👏', sortOrder: 12 },
  { id: 'preset-celebrate', label: '庆祝',  description: '撒花庆祝，值得纪念的时刻', tags: ['庆祝', '撒花', 'party', '开心', 'congrats'], src: '🎉', sortOrder: 13 },
  { id: 'preset-cheer',    label: '加油',   description: '双手举起，为对方加油打气', tags: ['加油', '打气', '鼓励', 'cheer'], src: '🙌', sortOrder: 14 },
  { id: 'preset-strong',   label: '力量',   description: '握紧拳头，表示力量或决心', tags: ['力量', '加油', '决心', '肌肉', 'strong'], src: '💪', sortOrder: 15 },
  { id: 'preset-think',    label: '思考',   description: '手托下巴，认真思考中', tags: ['思考', '想想', '考虑', 'think'], src: '🤔', sortOrder: 16 },
  { id: 'preset-shrug',    label: '摊手',   description: '摊手耸肩，无奈或不知道', tags: ['摊手', '无奈', '不知道', 'shrug'], src: '🤷', sortOrder: 17 },
  { id: 'preset-peek',     label: '偷瞄',   description: '偷偷看一眼，好奇或观望', tags: ['偷瞄', '看看', '好奇', 'peek', 'eyes'], src: '👀', sortOrder: 18 },
  { id: 'preset-sleepy',   label: '困了',   description: '困了想睡，或敷衍打发', tags: ['困', '睡觉', '累了', '困倦', 'sleepy'], src: '😴', sortOrder: 19 },
  { id: 'preset-tear',     label: '感动',   description: '眼眶湿润，被感动到', tags: ['感动', '泪目', '温暖', 'tear', 'touched'], src: '🥹', sortOrder: 20 },
  { id: 'preset-sad',      label: '难过',   description: '眼泪落下，伤心或失落', tags: ['难过', '伤心', '哭', 'sad', 'cry'], src: '😢', sortOrder: 21 },
  { id: 'preset-plead',    label: '拜托',   description: '双手合十，恳求或拜托', tags: ['拜托', '求', '恳求', '谢谢', 'please'], src: '🙏', sortOrder: 22 },
  { id: 'preset-sweat',    label: '尴尬',   description: '尴尬地笑，冷汗直冒', tags: ['尴尬', '无奈', '苦笑', 'sweat'], src: '😅', sortOrder: 23 },
  { id: 'preset-eye-roll', label: '翻白眼', description: '翻白眼，无语或不屑', tags: ['翻白眼', '无语', '不屑', 'eye-roll'], src: '🙄', sortOrder: 24 },
  { id: 'preset-unamused', label: '不爽',   description: '撇嘴不高兴，有点不爽', tags: ['不爽', '撇嘴', '不高兴', 'unamused'], src: '😒', sortOrder: 25 },
  { id: 'preset-surprise', label: '意外',   description: '惊讶张嘴，没想到', tags: ['意外', '惊讶', '吃惊', 'surprise'], src: '😦', sortOrder: 26 },
  { id: 'preset-fish',     label: '摸鱼',   description: '一条鱼，指代摸鱼偷懒', tags: ['摸鱼', '偷懒', '闲着', 'fish'], src: '🐠', sortOrder: 27 },
];

// 自动建表（开发阶段）- 分条执行避免多语句执行问题
async function ensureTables() {
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      theme_id TEXT NOT NULL DEFAULT 'morning-light',
      custom_theme_config TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL DEFAULT '{}',
      evolution_log TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      visitor_id TEXT,
      visitor_session_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_owner_in_control INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'visible',
      reveal_at INTEGER,
      metadata TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
    `CREATE TABLE IF NOT EXISTS stickers (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '[]',
      kind TEXT NOT NULL,
      src TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
  ];
  // 兼容旧库：加 status / reveal_at 列（如不存在）
  const migrations = [
    `ALTER TABLE messages ADD COLUMN status TEXT NOT NULL DEFAULT 'visible'`,
    `ALTER TABLE messages ADD COLUMN reveal_at INTEGER`,
  ];
  for (const sql of statements) {
    try {
      await client.execute(sql);
    } catch (e) {
      console.error('ensureTables error:', e);
    }
  }
  for (const sql of migrations) {
    try {
      await client.execute(sql);
      // 列已存在 — 静默忽略
    } catch (e) {
      // 列已存在 — 静默忽略
    }
  }

  // ===== 一次性数据回填 =====
  // 问题历史：
  // 1. 最初 schema 用 CURRENT_TIMESTAMP → 存了 TEXT 字符串 "YYYY-MM-DD HH:MM:SS"
  // 2. 后来改为 unixepoch() → 新数据存 INTEGER Unix 秒
  // 3. SQLite 是弱类型，同一列混存 TEXT 和 INTEGER
  // 4. ORDER BY created_at 时 INTEGER < TEXT → 新消息排到旧消息前面
  //    → 前端滚到底部只看到旧消息 → "新消息消失"
  //
  // 修复策略（幂等，跑过一次后 WHERE 条件不再匹配）：
  // - TEXT 格式：strftime('%s', ...) 转为 INTEGER Unix 秒
  // - 0 值（旧回填遗留）：unixepoch() 填当前时间
  const dataBackfills = [
    `UPDATE messages SET created_at = strftime('%s', created_at) WHERE typeof(created_at) = 'text'`,
    `UPDATE conversations SET created_at = strftime('%s', created_at) WHERE typeof(created_at) = 'text'`,
    `UPDATE conversations SET updated_at = strftime('%s', updated_at) WHERE typeof(updated_at) = 'text'`,
    `UPDATE users SET created_at = strftime('%s', created_at) WHERE typeof(created_at) = 'text'`,
    `UPDATE users SET updated_at = strftime('%s', updated_at) WHERE typeof(updated_at) = 'text'`,
    `UPDATE profiles SET created_at = strftime('%s', created_at) WHERE typeof(created_at) = 'text'`,
    `UPDATE profiles SET updated_at = strftime('%s', updated_at) WHERE typeof(updated_at) = 'text'`,
    `UPDATE messages SET created_at = unixepoch() WHERE created_at = 0`,
    `UPDATE conversations SET created_at = unixepoch(), updated_at = unixepoch() WHERE created_at = 0 OR updated_at = 0`,
    `UPDATE users SET created_at = unixepoch(), updated_at = unixepoch() WHERE created_at = 0 OR updated_at = 0`,
    `UPDATE profiles SET created_at = unixepoch(), updated_at = unixepoch() WHERE created_at = 0 OR updated_at = 0`,
  ];
  for (const sql of dataBackfills) {
    try {
      await client.execute(sql);
    } catch (e) {
      console.error('Data backfill error:', e);
    }
  }

  // ===== 种子：系统预设表情包（owner_user_id IS NULL）=====
  // 仅当 stickers 表中没有任何预设时插入（幂等，重复启动不会重复种子）
  try {
    const result = await client.execute(
      `SELECT COUNT(*) as c FROM stickers WHERE owner_user_id IS NULL`
    );
    // libsql Row 是 IndexedObject，类型上不暴露列名 — 通过 unknown 二次断言拿到 c 列
    const count = Number((result.rows[0] as unknown as { c?: number | bigint | string } | undefined)?.c ?? 0);
    if (count === 0) {
      for (const s of PRESET_STICKERS) {
        await client.execute({
          sql: `INSERT INTO stickers (id, owner_user_id, label, description, tags, kind, src, sort_order)
                VALUES (?, NULL, ?, ?, ?, 'emoji', ?, ?)`,
          args: [s.id, s.label, s.description, JSON.stringify(s.tags), s.src, s.sortOrder],
        });
      }
    }
  } catch (e) {
    console.error('Seed preset stickers error:', e);
  }
}

ensureTables();

export const db = drizzle(client, { schema });
export { schema };

