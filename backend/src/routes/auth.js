import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import pool from '../config/database.js'
import { verifyToken } from '../middleware/auth.js'

const router = Router()

router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {}

    if (!email || !password) {
      return res.status(400).json({ pesan: 'Email dan password wajib diisi.' })
    }

    const [rows] = await pool.query(
      'SELECT id_admin, nama_admin, email, password, created_at FROM admin WHERE email = ?',
      [email]
    )
    const admin = rows[0]

    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({ pesan: 'Email atau password salah.' })
    }

    const token = jwt.sign(
      { id_admin: admin.id_admin, email: admin.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    )

    res.json({
      data: {
        token,
        admin: {
          id_admin: admin.id_admin,
          nama_admin: admin.nama_admin,
          email: admin.email,
          created_at: admin.created_at,
        },
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Terjadi kesalahan pada server.' })
  }
})

router.get('/auth/undangan', async (req, res) => {
  const { token } = req.query
  if (!token || typeof token !== 'string') {
    return res.status(400).json({ pesan: 'Token undangan tidak ditemukan.' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    if (payload.tipe !== 'undangan_admin') {
      return res.status(400).json({ pesan: 'Link undangan tidak valid.' })
    }

    const [rows] = await pool.query(
      'SELECT id_admin, nama_admin, email FROM admin WHERE id_admin = ?',
      [payload.id_admin]
    )
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Akun admin tidak ditemukan.' })
    }

    res.json({ data: rows[0] })
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(410).json({ pesan: 'Link undangan sudah kedaluwarsa (berlaku maksimal 3 hari).' })
    }
    res.status(400).json({ pesan: 'Link undangan tidak valid.' })
  }
})

router.get('/auth/me', verifyToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id_admin, nama_admin, email, created_at, updated_at FROM admin WHERE id_admin = ?',
      [req.admin.id_admin]
    )
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Akun admin tidak ditemukan.' })
    }
    res.json({ data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Terjadi kesalahan pada server.' })
  }
})

export default router