import { config } from './config.mjs'
import mysql from 'mysql2'
import {randomUUID} from 'node:crypto'

var pool = mysql.createPool({
  host: config.host,
  user: config.user,
  password: config.password,
  database: config.database
})
    
const countIssueReviewers = (issueId) => new Promise((resolve, reject) => {
  pool.query(
    "SELECT COUNT(*) AS n FROM assignment JOIN paper ON assignment.paper_id = paper.id WHERE paper.issue_id = ?",
    [issueId],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results[0].n)
  )
})

const deleteIssue = (id) => new Promise((resolve, reject) => {
  pool.query(
    "DELETE FROM issue WHERE id = ?",
    [id],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results.affectedRows)
  )
})

export const handler = async (event) => {
  try {
    const id = (event.issueId || "").trim()
    if (!id) throw new Error("Issue ID is required")
    const n = await countIssueReviewers(id)
    if (n > 0) throw new Error("Cannot delete an issue once reviewers are assigned to its papers")
    const rows = await deleteIssue(id)
    if (rows === 0) throw new Error("Issue not found")
    return { statusCode: 200, body: JSON.stringify({ id }) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}