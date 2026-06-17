const pool = require('../config/db');

/** Ensure reply_to_id column exists — compatible with all MySQL 8.x versions */
let _migrated = false;
const ensureReplyColumn = async () => {
  if (_migrated) return;

  // Check if column already exists before trying to add it
  const [cols] = await pool.query(`
    SELECT COUNT(*) AS cnt
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME   = 'chat_messages'
      AND COLUMN_NAME  = 'reply_to_id'
  `);

  if (cols[0].cnt === 0) {
    await pool.query(`
      ALTER TABLE chat_messages
      ADD COLUMN reply_to_id INT UNSIGNED DEFAULT NULL,
      ADD FOREIGN KEY (reply_to_id) REFERENCES chat_messages(id) ON DELETE SET NULL
    `);
  }

  _migrated = true;
};

/** Base SELECT fragment with reply join */
const SELECT_MSG = `
  SELECT m.id, m.message, m.created_at, m.reply_to_id,
         u.id as user_id, u.full_name as sender, u.role, u.avatar_url,
         rm.message   as reply_text,
         ru.full_name as reply_sender
  FROM   chat_messages m
  JOIN   users u  ON m.user_id = u.id
  LEFT JOIN chat_messages rm ON m.reply_to_id = rm.id
  LEFT JOIN users ru ON rm.user_id = ru.id
`;

/**
 * Get last 50 non-deleted chat messages (with reply context)
 */
const getMessages = async () => {
  await ensureReplyColumn();
  const [rows] = await pool.query(
    `${SELECT_MSG} WHERE m.is_deleted = 0 ORDER BY m.created_at DESC LIMIT 50`
  );
  return rows.reverse();
};

/**
 * Save a message to DB and return it with sender info + reply context
 */
const saveMessage = async ({ userId, message, replyToId = null }) => {
  await ensureReplyColumn();
  const [result] = await pool.query(
    'INSERT INTO chat_messages (user_id, message, reply_to_id) VALUES (?, ?, ?)',
    [userId, message, replyToId || null]
  );
  const [rows] = await pool.query(
    `${SELECT_MSG} WHERE m.id = ?`,
    [result.insertId]
  );
  return rows[0];
};

/**
 * Soft-delete a message (admin only)
 */
const deleteMessage = async ({ messageId }) => {
  const [rows] = await pool.query('SELECT id FROM chat_messages WHERE id = ?', [messageId]);
  if (!rows.length) throw { status: 404, message: 'Message not found.' };
  await pool.query('UPDATE chat_messages SET is_deleted = 1 WHERE id = ?', [messageId]);
  return { messageId };
};

module.exports = { getMessages, saveMessage, deleteMessage };
