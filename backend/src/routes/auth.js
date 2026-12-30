import { Router } from 'express'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import pool from '../config/database.js'
import { verifyToken } from '../middleware/auth.js'
import { kirimOtpResetPassword } from '../utils/email.js'

const router = Router()

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const OTP_MASA_BERLAKU_MS = 10 * 60 * 1000
const OTP_MAKS_PERCOBAAN = 5
// Penyimpanan OTP sementara di memori: email -> { id_admin, otp, expiresAt, attempts }
const otpStore = new Map()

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

router.post('/auth/lupa-sandi', async (req, res) => {
  try {
    const emailBersih = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''

    if (!emailBersih) {
      return res.status(400).json({ pesan: 'Email wajib diisi.' })
    }
    if (!EMAIL_REGEX.test(emailBersih)) {
      return res.status(400).json({ pesan: 'Format alamat email tidak valid.' })
    }

    const [rows] = await pool.query(
      'SELECT id_admin, nama_admin, email FROM admin WHERE email = ?',
      [emailBersih]
    )
    const admin = rows[0]
    if (!admin) {
      return res.status(404).json({ pesan: 'Email tidak terdaftar sebagai admin.' })
    }

    const otp = String(crypto.randomInt(100000, 1000000))
    const infoEmail = await kirimOtpResetPassword({
      nama_admin: admin.nama_admin,
      email: admin.email,
      otp,
    })

    if (!infoEmail.terkirim) {
      return res.status(500).json({ pesan: 'Gagal mengirim kode OTP. Konfigurasi SMTP belum aktif.' })
    }

    otpStore.set(emailBersih, {
      id_admin: admin.id_admin,
      otp,
      expiresAt: Date.now() + OTP_MASA_BERLAKU_MS,
      attempts: 0,
    })

    res.json({ pesan: 'Kode OTP berhasil dikirim ke email Anda.' })
  } catch (err) {
    console.error('Gagal kirim OTP:', err)
    res.status(500).json({ pesan: 'Gagal mengirim kode OTP ke email.' })
  }
})

router.post('/auth/verifikasi-otp', (req, res) => {
  const emailBersih = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const otpInput = typeof req.body?.otp === 'string' ? req.body.otp.trim() : ''

  if (!emailBersih || !/^\d{6}$/.test(otpInput)) {
    return res.status(400).json({ pesan: 'Email dan 6 digit kode OTP wajib diisi.' })
  }

  const entry = otpStore.get(emailBersih)
  if (!entry || Date.now() > entry.expiresAt) {
    otpStore.delete(emailBersih)
    return res.status(400).json({ pesan: 'Kode OTP tidak ditemukan atau sudah kedaluwarsa.' })
  }

  if (entry.attempts >= OTP_MAKS_PERCOBAAN) {
    otpStore.delete(emailBersih)
    return res.status(429).json({ pesan: 'Terlalu banyak percobaan. Silakan minta kode OTP baru.' })
  }

  if (otpInput !== entry.otp) {
    entry.attempts += 1
    return res.status(400).json({ pesan: 'Kode OTP salah. Silakan periksa kembali email Anda.' })
  }

  otpStore.delete(emailBersih)

  const resetToken = jwt.sign(
    { id_admin: entry.id_admin, email: emailBersih, tipe: 'reset_sandi' },
    process.env.JWT_SECRET,
    { expiresIn: '10m' }
  )

  res.json({ pesan: 'Kode OTP valid.', data: { reset_token: resetToken } })
})

router.post('/auth/reset-sandi', async (req, res) => {
  try {
    const { reset_token, password_baru } = req.body || {}

    if (!reset_token || typeof reset_token !== 'string') {
      return res.status(400).json({ pesan: 'Sesi reset kata sandi tidak valid.' })
    }
    if (typeof password_baru !== 'string' || password_baru.length < 6) {
      return res.status(400).json({ pesan: 'Kata sandi baru minimal 6 karakter.' })
    }

    let payload
    try {
      payload = jwt.verify(reset_token, process.env.JWT_SECRET)
    } catch {
      return res.status(400).json({ pesan: 'Sesi reset kata sandi kedaluwarsa. Silakan ulangi dari awal.' })
    }

    if (payload.tipe !== 'reset_sandi') {
      return res.status(400).json({ pesan: 'Token reset kata sandi tidak valid.' })
    }

    const hash = await bcrypt.hash(password_baru, 10)
    const [hasil] = await pool.query(
      'UPDATE admin SET password = ? WHERE id_admin = ?',
      [hash, payload.id_admin]
    )

    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: 'Akun admin tidak ditemukan.' })
    }

    res.json({ pesan: 'Kata sandi berhasil diperbarui.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal memperbarui kata sandi.' })
  }
})

export default router