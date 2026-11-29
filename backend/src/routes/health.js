import { Router } from 'express'
import pool from '../config/database.js'

const router = Router()

router.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ data: { status: 'ok', database: 'terhubung' } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Database tidak terhubung.' })
  }
})

export default router