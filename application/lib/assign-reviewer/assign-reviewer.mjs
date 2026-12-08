import { config } from './config.mjs'
import mysql from 'mysql2'
import {randomUUID} from 'node:crypto'

var pool = mysql.createPool({
  host: config.host,
  user: config.user,
  password: config.password,
  database: config.database
})
  
const countAssignment = (paperId, email) => new Promise((resolve, reject) => {
  pool.query(
    "SELECT COUNT(*) AS n FROM assignment WHERE paper_id = ? AND email = ?",
    [paperId, email],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results[0].n)
  )
})

const insertAssignment = (id, paperId, email, deadline) => new Promise((resolve, reject) => {
  pool.query(
    "INSERT INTO assignment (id, paper_id, email, deadline) VALUES (?, ?, ?, ?)",
    [id, paperId, email, deadline],
    (error) => error ? reject(error.sqlMessage) : resolve(id))    
})

export const handler = async (event) => {
  try {
    const paperId = (event.paperId || "").trim()
    if (!paperId) throw new Error("Paper ID is required")
    
    const email = (event.email || "").trim().toLowerCase()
    if (!email) throw new Error("Reviewer email is required")
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address")

    const deadline = (event.deadline || "").trim()
    if (!deadline) throw new Error("Set a review deadline")
    
    const n = await countAssignment(paperId, email)
    if (n > 0) throw new Error("That reviewer is already assigned to this paper")
    
    const id = randomUUID()
    await insertAssignment(id, paperId, email, deadline)
    return { statusCode: 200, body: JSON.stringify({ id }) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}