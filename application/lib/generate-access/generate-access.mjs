import { config } from './config.mjs'
import mysql from 'mysql2'
import {randomUUID, randomInt} from 'node:crypto'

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

const setAccess = (assignmentId, token, pin) => new Promise((resolve, reject) => {
  pool.query(
    "UPDATE assignment SET token = ?, pin = ? WHERE id = ?",
    [token, pin,  assignmentId],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results.affectedRows)
  )
})

export const handler = async (event) => {
  try {
    const assignmentId = (event.assignmentId || "").trim()
    if (!assignmentId) throw new Error("Assignment ID is required")
    const status = await getStatus(assignmentId)
    if (!status) throw new Error("Assignment not found")
    if (status === "completed") throw new Error("This review is already complete")
    const token = randomUUID()
    const pin = String(randomInt(100000, 1000000)).padStart(6, '0')
    const rows = await setAccess(assignmentId, token, pin)
    if (rows === 0) throw new Error("Assignment not found")
    return { statusCode: 200, body: JSON.stringify({ assignmentId, token, pin }) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}