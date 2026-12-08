import { config } from './config.mjs'
import mysql from 'mysql2'

var pool = mysql.createPool({
  host: config.host,
  user: config.user,
  password: config.password,
  database: config.database
})
    
const countReviewers = (paperId) => new Promise((resolve, reject) => {
  pool.query(
    "SELECT COUNT(*) AS n FROM assignment WHERE paper_id = ?",
    [paperId],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results[0].n)
  )
})

const countIncomplete = (paperId) => new Promise((resolve, reject) => {
  pool.query(
    "SELECT COUNT(*) AS n FROM assignment WHERE paper_id = ? AND status <> 'completed'",
    [paperId],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results[0].n)
  )
})

const closePaper = (id) => new Promise((resolve, reject) => {
  pool.query(
    "DELETE FROM paper WHERE id = ?",
    [id],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results.affectedRows)
  )
})

export const handler = async (event) => {
  try {
    const id = (event.paperId || "").trim()
    if (!id) throw new Error("Paper ID is required")
    const total = await countReviewers(id)
    const incomplete = await countIncomplete(id)
    if (total === 0 || incomplete > 0) throw new Error("All assigned reviews must be completed before closing a paper")
    const rows = await closePaper(id)
    if (rows === 0) throw new Error("Paper not found")
    return { statusCode: 200, body: JSON.stringify({ id }) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}