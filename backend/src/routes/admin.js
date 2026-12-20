import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import pool from '../config/database.js'
import { verifyToken } from '../middleware/auth.js'
import { kirimUndanganAdmin } from '../utils/email.js'

const router = Router()

const KOLOM = 'id_admin, nama_admin, email, created_at, updated_at'
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Daftar semua akun admin (tanpa password)
router.get('/admin', verifyToken, async (req, res) => {
  try {
    const [rows] = await pool.query(`SELECT ${KOLOM} FROM admin ORDER BY id_admin ASC`)
    res.json({ data: rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil data admin.' })
  }
})

// Tambah akun admin baru
router.post('/admin', verifyToken, async (req, res) => {
  try {
    const { nama_admin, email, password } = req.body || {}
    const nama = typeof nama_admin === 'string' ? nama_admin.trim() : ''
    const emailBersih = typeof email === 'string' ? email.trim().toLowerCase() : ''

    if (!nama || !emailBersih || !password) {
      return res.status(400).json({ pesan: 'Nama, email, dan password wajib diisi.' })
    }

    if (!EMAIL_REGEX.test(emailBersih)) {
      return res.status(400).json({ pesan: 'Format email tidak valid.' })
    }

        if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ pesan: 'Password minimal 8 karakter.' })
    }

    const hash = await bcrypt.hash(password, 10)
    let hasil
    try {
      ;[hasil] = await pool.query(
        'INSERT INTO admin (nama_admin, email, password) VALUES (?, ?, ?)',
        [nama, emailBersih, hash]
      )
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ pesan: 'Email sudah digunakan.' })
      }
      throw err
    }

    const [rows] = await pool.query(`SELECT ${KOLOM} FROM admin WHERE id_admin = ?`, [hasil.insertId])

    const inviteToken = jwt.sign(
      { id_admin: rows[0].id_admin, email: rows[0].email, tipe: 'undangan_admin' },
      process.env.JWT_SECRET,
      { expiresIn: '3d' }
    )

    let emailTerkirim = false
    try {
            const infoEmail = await kirimUndanganAdmin({
        nama_admin: nama,
        email: emailBersih,
        password,
        inviteToken,
        asalUrl: `${req.protocol}://${req.get('host')}`,
      })
      emailTerkirim = infoEmail.terkirim
    } catch (emailErr) {
      console.error('Gagal mengirim email undangan admin:', emailErr.message)
    }

    res.status(201).json({
      pesan: emailTerkirim
        ? 'Akun admin berhasil ditambahkan dan undangan email telah dikirim.'
        : 'Akun admin berhasil ditambahkan.',
      email_terkirim: emailTerkirim,
      data: rows[0],
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal menambahkan akun admin.' })
  }
})

// Edit akun admin sendiri berdasarkan id_admin dari token (hanya nama dan opsional password)
router.put('/admin/profil', verifyToken, async (req, res) => {
  try {
    const { nama_admin, password_lama, password_baru } = req.body || {}
    const nama = typeof nama_admin === 'string' ? nama_admin.trim() : ''

    if (!nama) {
      return res.status(400).json({ pesan: 'Nama wajib diisi.' })
    }

    const [existingRows] = await pool.query(
      'SELECT id_admin, password FROM admin WHERE id_admin = ?',
      [req.admin.id_admin]
    )
    if (existingRows.length === 0) {
      return res.status(404).json({ pesan: 'Akun admin tidak ditemukan.' })
    }

    let passwordHash = null
    if (password_baru) {
      if (typeof password_baru !== 'string' || password_baru.length < 8) {
        return res.status(400).json({ pesan: 'Password baru minimal 8 karakter.' })
      }
      if (!password_lama) {
        return res.status(400).json({ pesan: 'Password lama wajib diisi untuk mengganti password.' })
      }
      const cocok = await bcrypt.compare(password_lama, existingRows[0].password)
      if (!cocok) {
        return res.status(401).json({ pesan: 'Password lama tidak sesuai.' })
      }
      passwordHash = await bcrypt.hash(password_baru, 10)
    }

    if (passwordHash) {
      await pool.query(
        'UPDATE admin SET nama_admin = ?, password = ? WHERE id_admin = ?',
        [nama, passwordHash, req.admin.id_admin]
      )
    } else {
      await pool.query(
        'UPDATE admin SET nama_admin = ? WHERE id_admin = ?',
        [nama, req.admin.id_admin]
      )
    }

    const [rows] = await pool.query(`SELECT ${KOLOM} FROM admin WHERE id_admin = ?`, [req.admin.id_admin])
    res.json({ pesan: 'Profil admin berhasil diperbarui.', data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal memperbarui profil admin.' })
  }
})

export default router
