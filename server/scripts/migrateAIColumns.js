/**
 * Migration: Add AI analysis columns to complaints table
 * Run: node scripts/migrateAIColumns.js
 */
require('dotenv').config();
const pool = require('../src/config/db');

async function migrate() {
  console.log('🔄 Running AI columns migration...');

  const conn = await pool.getConnection();
  try {
    // Helper: add column only if it doesn't already exist
    async function addColumnIfMissing(table, column, definition) {
      const [rows] = await conn.query(
        `SELECT COUNT(*) as cnt
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME   = ?
           AND COLUMN_NAME  = ?`,
        [table, column]
      );
      if (rows[0].cnt === 0) {
        await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
        console.log(`  ✅ Added column: ${column}`);
      } else {
        console.log(`  ⏭  Column already exists: ${column}`);
      }
    }

    await addColumnIfMissing(
      'complaints', 'ai_analysis',
      "JSON NULL COMMENT 'Gemini AI analysis result stored at submission time'"
    );

    await addColumnIfMissing(
      'complaints', 'ai_priority',
      "ENUM('Low','Medium','High','Critical') NULL COMMENT 'AI-predicted priority level'"
    );

    console.log('\n✅ Migration complete. No existing data was modified.\n');
  } finally {
    conn.release();
    process.exit(0);
  }
}

migrate().catch((err) => {
  console.error('❌ Migration failed:', err.message);
  process.exit(1);
});
