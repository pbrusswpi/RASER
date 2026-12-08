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

const saveAnswer = (assignmentId, questionId, rating, text) => new Promise((resolve, reject) => {
  pool.query(
    "INSERT INTO answer (assignment_id, question_id, rating, text) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE rating = VALUES(rating), text = VALUES(text)",
    [assignmentId, questionId, rating, text],
    (error) => error ? reject(error.sqlMessage) : resolve()
  )
})

const markInProgress = (assignmentId) => new Promise((resolve, reject) => {
  pool.query(
    "UPDATE assignment SET status = 'in_progress' WHERE id = ?",
    [assignmentId],
    (error) => error ? reject(error.sqlMessage) : resolve()
  )
})

export const handler = async (event) => {
  try {
    const assignmentId = (event.assignmentId || "").trim()
    const questionId = (event.questionId || "").trim()
    const rating = Number(event.rating)
    const text = (event.text || "").trim()
    if (!assignmentId) throw new Error("Assignment ID is required")
    if (!questionId) throw new Error("Question ID is required")
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Rating must be 1 to 5")
    if (!text) throw new Error("An explanation is required")
    const status = await getStatus(assignmentId)
    if (!status) throw new Error("Assignment not found")
    if (status === "completed") throw new Error("This review is complete and can no longer be changed")
    await saveAnswer(assignmentId, questionId, rating, text)
    await markInProgress(assignmentId)
    return { statusCode: 200, body: JSON.stringify({ assignmentId }) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}