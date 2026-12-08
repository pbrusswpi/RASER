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
    "SELECT status FROM assignment WHERE id = ?",
    [id],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results.length ? results[0].status : null)
  );
})

const unassignReviewer = (assignmentId) => new Promise((resolve, reject) => {
  pool.query(
    "DELETE FROM assignment WHERE id = ?",
    [assignmentId],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results.affectedRows)
  )
})

export const handler = async (event) => {
  try {
    const assignmentId = (event.assignmentId || "").trim()
    if (!assignmentId) throw new Error("Assignment ID is required")
    const status = await getStatus(assignmentId)
    if (!status) throw new Error("Assignment not found")
    if (status === "completed") throw new Error("A completed review cannot be unassigned")
    const rows = await unassignReviewer(assignmentId)
    if (rows === 0) throw new Error("Assignment not found")
    return { statusCode: 200, body: JSON.stringify({ assignmentId }) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}