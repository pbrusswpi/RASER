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

const countQuestions = (assignmentId) => new Promise((resolve, reject) => {
  pool.query(
    "SELECT COUNT(*) AS n FROM question JOIN paper ON question.rubric_id = paper.rubric_id JOIN assignment ON assignment.paper_id = paper.id WHERE assignment.id = ?",
    [assignmentId],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results[0].n)
  )
})

const countAnswers = (assignmentId) => new Promise((resolve, reject) => {
  pool.query(
    "SELECT COUNT(*) AS n FROM answer WHERE assignment_id = ?",
    [assignmentId],
    (error, results) => error ? reject(error.sqlMessage) : resolve(results[0].n)
  )
})

const markCompleted = (assignmentId) => new Promise((resolve, reject) => {
  pool.query(
    "UPDATE assignment SET status = 'completed', completed_at = NOW() WHERE id = ?",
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
    if (status === "completed") throw new Error("This review is complete and can no longer be changed")
    const questions = await countQuestions(assignmentId)
    const answers = await countAnswers(assignmentId)
    if (answers < questions) throw new Error("Answer every question before completing the review")
    const rows = await markCompleted(assignmentId)
    if (rows === 0) throw new Error("Assignment not found")
    return { statusCode: 200, body: JSON.stringify({ assignmentId }) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}