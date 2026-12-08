import { config } from './config.mjs'
import mysql from 'mysql2'

var pool = mysql.createPool({
  host: config.host,
  user: config.user,
  password: config.password,
  database: config.database
})
    
const getStatus = (id) => new Promise((resolve, reject) => {
  pool.query(
    "SELECT status FROM rubric WHERE id = ?",
    [id],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results.length ? results[0].status : null)
  );
})

const adopt = (journalId, rubricId) => new Promise((resolve, reject) => {
  pool.query(
    "INSERT IGNORE INTO journal_rubric (journal_id, rubric_id) VALUES (?, ?)",
    [journalId, rubricId],
    (error) => error ? reject(error.sqlMessage) : resolve())
})

export const handler = async (event) => {
  try {
    const journalId = (event.journalId || "").trim()
    if (!journalId) throw new Error("Journal ID is required")
    const rubricId = (event.rubricId || "").trim()
    if (!rubricId) throw new Error("Rubric ID is required")
    const status = await getStatus(rubricId)
    if (!status) throw new Error("Rubric not found")
    if (status !== "published") throw new Error("Only published rubrics can be adopted")
    await adopt(journalId, rubricId)
    return { statusCode: 200, body: JSON.stringify({ journalId, rubricId }) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}