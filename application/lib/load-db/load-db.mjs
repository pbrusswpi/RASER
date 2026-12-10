import { config } from './config.mjs'
import mysql from 'mysql2'

var pool = mysql.createPool({
  host: config.host,
  user: config.user,
  password: config.password,
  database: config.database
})
    
const query = (sql, params) => new Promise((resolve, reject) => {
  pool.query(
    sql,
    params,
    (error, rows) => error ? reject(error.sqlMessage) : resolve(rows))
})

export const handler = async () => {
  try {
    const rubrics   = await query("SELECT * FROM rubric", [])
    const questions = await query("SELECT * FROM question", [])
    const journals  = await query("SELECT * FROM journal", [])
    const adopted   = await query("SELECT * FROM journal_rubric", [])
    const issues    = await query("SELECT * FROM issue", [])
    const papers    = await query("SELECT * FROM paper", [])
    const assigns   = await query("SELECT * FROM assignment", [])
    const answers   = await query("SELECT * FROM answer", [])

    const db = {
      rubrics: rubrics.map((r) => ({
        id: r.id, name: r.name, status: r.status,
        lowThreshold: r.low_threshold, highThreshold: r.high_threshold,
        publishedAt: r.published_at ?? undefined, deprecatedAt: r.deprecated_at ?? undefined,
        replacedBy: r.replaced_by ?? undefined,
        questions: questions.filter((q) => q.rubric_id === r.id).map((q) => ({
          id: q.id, section: q.section, text: q.text,
          explanations: { 5: q.exp5, 4: q.exp4, 3: q.exp3, 2: q.exp2, 1: q.exp1 },
        })),
      })),
      journals: journals.map((j) => ({
        id: j.id, name: j.name, status: j.status,
        adoptedRubricIds: adopted.filter((a) => a.journal_id === j.id).map((a) => a.rubric_id),
      })),
      issues: issues.map((i) => ({ id: i.id, journalId: i.journal_id, volume: i.volume, number: i.number })),
      papers: papers.map((p) => ({ id: p.id, issueId: p.issue_id, title: p.title, authors: p.authors, rubricId: p.rubric_id })),
      assignments: assigns.map((a) => ({
        id: a.id, paperId: a.paper_id, email: a.email, deadline: a.deadline, status: a.status,
        token: a.token ?? undefined, pin: a.pin ?? undefined, completedAt: a.completed_at ?? undefined,
        answers: Object.fromEntries(answers.filter((x) => x.assignment_id === a.id)
          .map((x) => [x.question_id, { rating: x.rating, text: x.text }])),
      })),
    }
    return { statusCode: 200, body: JSON.stringify(db) }
  } catch (error) {
    return { statusCode: 400, body: JSON.stringify({ error: String(error) }) }
  }
}