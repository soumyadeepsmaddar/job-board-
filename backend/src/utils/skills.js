// `table` and `column` are fixed strings from our own code, never user input.
async function setSkills(db, table, column, ownerId, names = []) {
  const unique = [...new Map(names.map((s) => [s.trim().toLowerCase(), s.trim()])).values()].filter(Boolean);
  await db.query(`DELETE FROM ${table} WHERE ${column} = ?`, [ownerId]);
  for (const name of unique) {
    const [r] = await db.query('INSERT INTO skills (name) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)', [name]);
    await db.query(`INSERT IGNORE INTO ${table} (${column}, skill_id) VALUES (?, ?)`, [ownerId, r.insertId]);
  }
}

async function getSkills(db, table, column, ownerId) {
  const [rows] = await db.query(
    `SELECT s.name FROM skills s JOIN ${table} t ON t.skill_id = s.id WHERE t.${column} = ? ORDER BY s.name`, [ownerId]);
  return rows.map((r) => r.name);
}
module.exports = { setSkills, getSkills };
