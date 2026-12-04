import { Router } from 'express'
import fs from 'fs/promises'
import path from 'path'
import pool from '../config/database.js'
import { uploadVideo, FOLDER_UPLOAD } from '../middleware/upload.js'

const router = Router()

const KOLOM = 'id_konten, judul_konten, nama_file, lokasi_file, durasi, ukuran_file, created_at'

async function hapusFileDisk(namaFileDisk) {
  try {
    await fs.unlink(path.join(FOLDER_UPLOAD, namaFileDisk))
  } catch (err) {
    console.error('Gagal menghapus file:', err.message)
  }
}

// Daftar konten (beserta jumlah playlist yang memakainya)
router.get('/konten', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT ${KOLOM},
        (SELECT COUNT(*) FROM item_playlist ip WHERE ip.id_konten = konten.id_konten) AS jumlah_playlist
       FROM konten
       ORDER BY id_konten DESC`
    )
    res.json({ data: rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil data konten.' })
  }
})

// Detail satu konten
router.get('/konten/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(`SELECT ${KOLOM} FROM konten WHERE id_konten = ?`, [req.params.id])
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Konten tidak ditemukan.' })
    }
    res.json({ data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil data konten.' })
  }
})

// Unggah konten (form-data: judul_konten, durasi dalam detik, video)
router.post('/konten', uploadVideo, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ pesan: 'File video wajib diunggah.' })
    }

    const { judul_konten, durasi } = req.body || {}
    const detik = Math.round(Number(durasi))

    if (!judul_konten || !Number.isFinite(detik) || detik <= 0) {
      await hapusFileDisk(req.file.filename)
      return res.status(400).json({ pesan: 'Judul dan durasi (detik) wajib diisi dengan benar.' })
    }

    const [hasil] = await pool.query(
      `INSERT INTO konten (judul_konten, nama_file, lokasi_file, durasi, ukuran_file)
       VALUES (?, ?, ?, ?, ?)`,
      [judul_konten, req.file.originalname, `/uploads/${req.file.filename}`, detik, req.file.size]
    )

    const [rows] = await pool.query(`SELECT ${KOLOM} FROM konten WHERE id_konten = ?`, [hasil.insertId])
    res.status(201).json({ pesan: 'Konten berhasil diunggah.', data: rows[0] })
  } catch (err) {
    if (req.file) await hapusFileDisk(req.file.filename)
    console.error(err)
    res.status(500).json({ pesan: 'Gagal menyimpan konten.' })
  }
})

// Hapus konten
router.delete('/konten/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT lokasi_file FROM konten WHERE id_konten = ?', [req.params.id])
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Konten tidak ditemukan.' })
    }

    try {
      await pool.query('DELETE FROM konten WHERE id_konten = ?', [req.params.id])
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(409).json({ pesan: 'Konten masih dipakai di playlist. Keluarkan dulu dari playlist.' })
      }
      throw err
    }

    await hapusFileDisk(path.basename(rows[0].lokasi_file))
    res.json({ pesan: 'Konten berhasil dihapus.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal menghapus konten.' })
  }
})

export default router