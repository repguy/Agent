import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(50) UNIQUE NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      plan VARCHAR(20) DEFAULT 'free',
      avatar_color VARCHAR(7) DEFAULT '#7c3aed',
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS chats (
      id VARCHAR(100) PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(255) DEFAULT 'New Chat',
      preview_file VARCHAR(255),
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS messages (
      id SERIAL PRIMARY KEY,
      chat_id VARCHAR(100) REFERENCES chats(id) ON DELETE CASCADE,
      role VARCHAR(20) NOT NULL,
      content TEXT NOT NULL,
      parts JSONB DEFAULT '[]',
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);
}

export async function createUser({ username, email, passwordHash }) {
  const res = await pool.query(
    `INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email, plan, avatar_color, created_at`,
    [username, email, passwordHash]
  );
  return res.rows[0];
}

export async function getUserByEmail(email) {
  const res = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
  return res.rows[0] || null;
}

export async function getUserById(id) {
  const res = await pool.query(
    `SELECT id, username, email, plan, avatar_color, created_at FROM users WHERE id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

export async function createChat({ id, userId, title }) {
  const res = await pool.query(
    `INSERT INTO chats (id, user_id, title) VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET title = $3, updated_at = NOW()
     RETURNING *`,
    [id, userId, title]
  );
  return res.rows[0];
}

export async function updateChat({ id, title, previewFile }) {
  const fields = [];
  const vals = [];
  let i = 1;
  if (title !== undefined) { fields.push(`title = $${i++}`); vals.push(title); }
  if (previewFile !== undefined) { fields.push(`preview_file = $${i++}`); vals.push(previewFile); }
  fields.push(`updated_at = NOW()`);
  vals.push(id);
  const res = await pool.query(
    `UPDATE chats SET ${fields.join(', ')} WHERE id = $${i} RETURNING *`,
    vals
  );
  return res.rows[0];
}

export async function getUserChats(userId) {
  const res = await pool.query(
    `SELECT * FROM chats WHERE user_id = $1 ORDER BY updated_at DESC`,
    [userId]
  );
  return res.rows;
}

export async function deleteChatDb(id) {
  await pool.query(`DELETE FROM chats WHERE id = $1`, [id]);
}

export async function saveChatMessages(chatId, msgArray) {
  await pool.query(`DELETE FROM messages WHERE chat_id = $1`, [chatId]);
  for (const m of msgArray) {
    await pool.query(
      `INSERT INTO messages (chat_id, role, content, parts) VALUES ($1, $2, $3, $4)`,
      [chatId, m.role, m.content || '', JSON.stringify(m.parts || [])]
    );
  }
}

export async function getChatMessages(chatId) {
  const res = await pool.query(
    `SELECT * FROM messages WHERE chat_id = $1 ORDER BY created_at`,
    [chatId]
  );
  return res.rows.map(r => ({
    id: r.id,
    role: r.role,
    content: r.content,
    parts: r.parts || [],
    streaming: false
  }));
}

export { pool };
