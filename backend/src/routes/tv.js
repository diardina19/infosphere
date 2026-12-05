import { Router } from 'express'
import pool from '../config/database.js'
import { verifyToken } from '../middleware/auth.js'

const router = Router()

// Semua endpoint TV wajib login
router.use('/tv', verifyToken)

const KOLOM = 'id_tv, kode_tv, nama_tv, ip_address, status_koneksi, last_seen_at, created_at, updated_at'

const POLA_IP = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/

async function ipDipakai(ip, kecualiId = 0) {
  const [rows] = await pool.query(
    'SELECT id_tv FROM tv WHERE ip_address = ? AND id_tv <> ?',
    [ip, kecualiId]
  )
  return rows.length > 0
}

// Mengembalikan { pesan } kalau input salah, atau { nama, ip } kalau benar
function cekInput(body) {
  const nama = (body.nama_tv || '').trim()
  const ip = (body.ip_address || '').trim()

  if (!nama) return { pesan: 'Nama TV wajib diisi.' }
  if (!POLA_IP.test(ip)) return { pesan: 'Alamat IP tidak valid. Contoh: 192.168.1.10' }
  return { nama, ip }
}

// Daftar semua TV
router.get('/tv', async (req, res) => {
  try {
    const [rows] = await pool.query(`SELECT ${KOLOM} FROM tv ORDER BY id_tv ASC`)
    res.json({ data: rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil data TV.' })
  }
})

// Detail satu TV
router.get('/tv/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(`SELECT ${KOLOM} FROM tv WHERE id_tv = ?`, [req.params.id])
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'TV tidak ditemukan.' })
    }
    res.json({ data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil data TV.' })
  }
})

// Tambah TV (kode_tv dibuat otomatis)
router.post('/tv', async (req, res) => {
  try {
    const input = cekInput(req.body || {})
    if (input.pesan) {
      return res.status(400).json({ pesan: input.pesan })
    }
    if (await ipDipakai(input.ip)) {
      return res.status(409).json({ pesan: 'Alamat IP sudah dipakai TV lain.' })
    }

    // Kode sementara, lalu diganti kode final berdasarkan id
    const [hasil] = await pool.query(
      'INSERT INTO tv (kode_tv, nama_tv, ip_address) VALUES (?, ?, ?)',
      [`TMP-${Date.now()}`, input.nama, input.ip]
    )
    const kode = `TV-${String(hasil.insertId).padStart(3, '0')}`
    await pool.query('UPDATE tv SET kode_tv = ? WHERE id_tv = ?', [kode, hasil.insertId])

    const [rows] = await pool.query(`SELECT ${KOLOM} FROM tv WHERE id_tv = ?`, [hasil.insertId])
    res.status(201).json({ pesan: 'TV berhasil ditambahkan.', data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal menambahkan TV.' })
  }
})

// Ubah nama dan alamat IP TV
router.put('/tv/:id', async (req, res) => {
  try {
    const input = cekInput(req.body || {})
    if (input.pesan) {
      return res.status(400).json({ pesan: input.pesan })
    }
    if (await ipDipakai(input.ip, Number(req.params.id))) {
      return res.status(409).json({ pesan: 'Alamat IP sudah dipakai TV lain.' })
    }

    const [hasil] = await pool.query(
      'UPDATE tv SET nama_tv = ?, ip_address = ? WHERE id_tv = ?',
      [input.nama, input.ip, req.params.id]
    )
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: 'TV tidak ditemukan.' })
    }

    const [rows] = await pool.query(`SELECT ${KOLOM} FROM tv WHERE id_tv = ?`, [req.params.id])
    res.json({ pesan: 'TV berhasil diperbarui.', data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal memperbarui TV.' })
  }
})

// Hapus TV
router.delete('/tv/:id', async (req, res) => {
  try {
    // TV yang sedang ikut playback berjalan tidak boleh dihapus
    const [aktif] = await pool.query(
      `SELECT tt.id_tv_tujuan
       FROM tv_tujuan tt
       JOIN playback p ON p.id_playback = tt.id_playback
       WHERE tt.id_tv = ? AND p.status_playback = 'berjalan'`,
      [req.params.id]
    )
    if (aktif.length > 0) {
      return res.status(409).json({ pesan: 'TV sedang menayangkan playlist. Hentikan dulu pemutarannya.' })
    }

    const [hasil] = await pool.query('DELETE FROM tv WHERE id_tv = ?', [req.params.id])
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: 'TV tidak ditemukan.' })
    }

    res.json({ pesan: 'TV berhasil dihapus.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal menghapus TV.' })
  }
})

export default router