import { Router } from 'express'
import pool from '../config/database.js'

const router = Router()

// Sementara: pakai admin dari token kalau ada, kalau tidak pakai admin 1
function ambilIdAdmin(req) {
  return req.admin?.id_admin || 1
}

async function playlistAda(id) {
  const [rows] = await pool.query('SELECT id_playlist FROM playlist WHERE id_playlist = ?', [id])
  return rows.length > 0
}

// Playlist yang sedang diputar tidak boleh diubah isinya atau dihapus
async function sedangDiputar(id) {
  const [rows] = await pool.query(
    "SELECT id_playback FROM playback WHERE id_playlist = ? AND status_playback = 'berjalan' LIMIT 1",
    [id]
  )
  return rows.length > 0
}

const PESAN_DIPUTAR = 'Playlist sedang diputar. Hentikan dulu pemutarannya.'

// Daftar playlist (jumlah konten dan total durasi dalam detik)
router.get('/playlist', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.id_playlist, p.nama_playlist, p.deskripsi, p.created_at, p.updated_at,
              COUNT(ip.id_item_playlist) AS jumlah_konten,
              CAST(COALESCE(SUM(k.durasi), 0) AS UNSIGNED) AS total_durasi
       FROM playlist p
       LEFT JOIN item_playlist ip ON ip.id_playlist = p.id_playlist
       LEFT JOIN konten k ON k.id_konten = ip.id_konten
       GROUP BY p.id_playlist
       ORDER BY p.id_playlist DESC`
    )
    res.json({ data: rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil data playlist.' })
  }
})

// Detail playlist beserta daftar konten (berurutan)
router.get('/playlist/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id_playlist, nama_playlist, deskripsi, created_at, updated_at FROM playlist WHERE id_playlist = ?',
      [req.params.id]
    )
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Playlist tidak ditemukan.' })
    }

    const [konten] = await pool.query(
      `SELECT ip.urutan, k.id_konten, k.judul_konten, k.durasi, k.lokasi_file
       FROM item_playlist ip
       JOIN konten k ON k.id_konten = ip.id_konten
       WHERE ip.id_playlist = ?
       ORDER BY ip.urutan ASC`,
      [req.params.id]
    )

    res.json({ data: { ...rows[0], konten } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil data playlist.' })
  }
})

// Buat playlist (kosong dulu)
router.post('/playlist', async (req, res) => {
  try {
    const { nama_playlist, deskripsi } = req.body || {}

    if (!nama_playlist || !nama_playlist.trim()) {
      return res.status(400).json({ pesan: 'Nama playlist wajib diisi.' })
    }

    const [hasil] = await pool.query(
      'INSERT INTO playlist (nama_playlist, deskripsi, id_admin) VALUES (?, ?, ?)',
      [nama_playlist.trim(), deskripsi || null, ambilIdAdmin(req)]
    )

    const [rows] = await pool.query('SELECT * FROM playlist WHERE id_playlist = ?', [hasil.insertId])
    res.status(201).json({ pesan: 'Playlist berhasil dibuat.', data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal membuat playlist.' })
  }
})

// Ubah nama dan deskripsi playlist
router.put('/playlist/:id', async (req, res) => {
  try {
    const { nama_playlist, deskripsi } = req.body || {}

    if (!nama_playlist || !nama_playlist.trim()) {
      return res.status(400).json({ pesan: 'Nama playlist wajib diisi.' })
    }

    const [hasil] = await pool.query(
      'UPDATE playlist SET nama_playlist = ?, deskripsi = ? WHERE id_playlist = ?',
      [nama_playlist.trim(), deskripsi || null, req.params.id]
    )

    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: 'Playlist tidak ditemukan.' })
    }

    const [rows] = await pool.query('SELECT * FROM playlist WHERE id_playlist = ?', [req.params.id])
    res.json({ pesan: 'Playlist berhasil diperbarui.', data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal memperbarui playlist.' })
  }
})

// Hapus playlist
router.delete('/playlist/:id', async (req, res) => {
  try {
    if (!(await playlistAda(req.params.id))) {
      return res.status(404).json({ pesan: 'Playlist tidak ditemukan.' })
    }
    if (await sedangDiputar(req.params.id)) {
      return res.status(409).json({ pesan: PESAN_DIPUTAR })
    }

    await pool.query('DELETE FROM playlist WHERE id_playlist = ?', [req.params.id])
    res.json({ pesan: 'Playlist berhasil dihapus.' })
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ pesan: 'Playlist sudah pernah diputar dan tidak bisa dihapus.' })
    }
    console.error(err)
    res.status(500).json({ pesan: 'Gagal menghapus playlist.' })
  }
})

// Tambah konten ke playlist (otomatis di urutan paling akhir)
router.post('/playlist/:id/konten', async (req, res) => {
  try {
    const { id_konten } = req.body || {}

    if (!id_konten) {
      return res.status(400).json({ pesan: 'id_konten wajib diisi.' })
    }
    if (!(await playlistAda(req.params.id))) {
      return res.status(404).json({ pesan: 'Playlist tidak ditemukan.' })
    }
    if (await sedangDiputar(req.params.id)) {
      return res.status(409).json({ pesan: PESAN_DIPUTAR })
    }

    const [maks] = await pool.query(
      'SELECT COALESCE(MAX(urutan), 0) AS maks FROM item_playlist WHERE id_playlist = ?',
      [req.params.id]
    )

    await pool.query(
      'INSERT INTO item_playlist (id_playlist, id_konten, urutan) VALUES (?, ?, ?)',
      [req.params.id, id_konten, maks[0].maks + 1]
    )

    res.status(201).json({ pesan: 'Konten berhasil ditambahkan ke playlist.' })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ pesan: 'Konten sudah ada di playlist ini.' })
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(404).json({ pesan: 'Konten tidak ditemukan.' })
    }
    console.error(err)
    res.status(500).json({ pesan: 'Gagal menambahkan konten ke playlist.' })
  }
})

// Keluarkan konten dari playlist (urutan sisanya dirapatkan lagi)
router.delete('/playlist/:id/konten/:idKonten', async (req, res) => {
  try {
    if (await sedangDiputar(req.params.id)) {
      return res.status(409).json({ pesan: PESAN_DIPUTAR })
    }

    const [item] = await pool.query(
      'SELECT urutan FROM item_playlist WHERE id_playlist = ? AND id_konten = ?',
      [req.params.id, req.params.idKonten]
    )
    if (item.length === 0) {
      return res.status(404).json({ pesan: 'Konten tidak ada di playlist ini.' })
    }

    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      await conn.query(
        'DELETE FROM item_playlist WHERE id_playlist = ? AND id_konten = ?',
        [req.params.id, req.params.idKonten]
      )
      await conn.query(
        'UPDATE item_playlist SET urutan = urutan - 1 WHERE id_playlist = ? AND urutan > ? ORDER BY urutan ASC',
        [req.params.id, item[0].urutan]
      )
      await conn.commit()
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }

    res.json({ pesan: 'Konten berhasil dikeluarkan dari playlist.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengeluarkan konten dari playlist.' })
  }
})

// Atur urutan: kirim seluruh id_konten dalam urutan baru, contoh { "urutan": [3, 1, 2] }
router.put('/playlist/:id/urutan', async (req, res) => {
  try {
    const { urutan } = req.body || {}

    if (!Array.isArray(urutan) || urutan.length === 0) {
      return res.status(400).json({ pesan: 'Daftar urutan wajib diisi.' })
    }
    if (!(await playlistAda(req.params.id))) {
      return res.status(404).json({ pesan: 'Playlist tidak ditemukan.' })
    }
    if (await sedangDiputar(req.params.id)) {
      return res.status(409).json({ pesan: PESAN_DIPUTAR })
    }

    // Daftar baru harus berisi konten yang sama persis dengan isi playlist
    const [items] = await pool.query(
      'SELECT id_konten FROM item_playlist WHERE id_playlist = ?',
      [req.params.id]
    )
    const idLama = items.map((i) => i.id_konten).sort((a, b) => a - b)
    const idBaru = urutan.map(Number).sort((a, b) => a - b)
    const sama = idLama.length === idBaru.length && idLama.every((v, i) => v === idBaru[i])

    if (!sama) {
      return res.status(400).json({ pesan: 'Daftar konten harus sama persis dengan isi playlist.' })
    }

    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      // Geser dulu agar tidak bentrok dengan aturan urutan yang unik
      await conn.query(
        'UPDATE item_playlist SET urutan = urutan + 1000 WHERE id_playlist = ?',
        [req.params.id]
      )
      for (let i = 0; i < urutan.length; i++) {
        await conn.query(
          'UPDATE item_playlist SET urutan = ? WHERE id_playlist = ? AND id_konten = ?',
          [i + 1, req.params.id, urutan[i]]
        )
      }
      await conn.commit()
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }

    res.json({ pesan: 'Urutan playlist berhasil diperbarui.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengatur urutan playlist.' })
  }
})

export default router