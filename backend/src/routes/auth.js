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
      'SELECT id_admin, nama_admin, email, password, status_admin FROM admin WHERE email = ?',
      [email]
    )
    const admin = rows[0]

    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({ pesan: 'Email atau password salah.' })
    }

    if (admin.status_admin !== 'aktif') {
      return res.status(403).json({ pesan: 'Akun tidak aktif.' })
    }

    const token = jwt.sign(
      { id_admin: admin.id_admin, email: admin.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    )

    res.json({
      data: {
        token,
        admin: { id_admin: admin.id_admin, nama_admin: admin.nama_admin, email: admin.email },
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Terjadi kesalahan pada server.' })
  }
})

router.get('/auth/me', verifyToken, (req, res) => {
  res.json({ data: req.admin })
})

export default router