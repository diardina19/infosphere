import { Router } from 'express'
import pool from '../config/database.js'
import {
  daftarkan,
  lepaskan,
  kirimKeRes,
  susunPayload,
  ambilSesiAktifTv,
  catatRiwayat,
  resetStatusTv,
  mulaiPenjagaSesi,
} from '../services/playbackService.js'

const router = Router()

resetStatusTv()
mulaiPenjagaSesi()

// Koneksi SSE dari player TV: /api/player/stream?kode=TV-001
router.get('/player/stream', async (req, res) => {
  const kode = String(req.query.kode || '').trim()
  if (!kode) {
    return res.status(400).json({ pesan: 'Kode TV wajib diisi.' })
  }

  let tv
  let sesi
  try {
    const [rows] = await pool.query('SELECT id_tv, nama_tv FROM tv WHERE kode_tv = ?', [kode])
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'TV tidak terdaftar.' })
    }
    tv = rows[0]
    sesi = await ambilSesiAktifTv(tv.id_tv)
  } catch (err) {
    console.error(err)
    return res.status(500).json({ pesan: 'Gagal membuka koneksi.' })
  }

  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.flushHeaders()

  daftarkan(tv.id_tv, res)

  try {
    await pool.query(
      "UPDATE tv SET status_koneksi = 'online', last_seen_at = ? WHERE id_tv = ?",
      [new Date(), tv.id_tv]
    )

    kirimKeRes(res, 'siap', { id_tv: tv.id_tv, nama_tv: tv.nama_tv })

    // Kalau TV tersambung kembali saat ada sesi berjalan, langsung kirim keadaan terbaru
    if (sesi) {
      kirimKeRes(res, 'play', await susunPayload(sesi))
      await pool.query(
        "UPDATE tv_tujuan SET status_sinkronisasi = 'tersinkron', last_sync_at = ? WHERE id_playback = ? AND id_tv = ?",
        [new Date(), sesi.id_playback, tv.id_tv]
      )
      await catatRiwayat({
        idPlayback: sesi.id_playback,
        idTv: tv.id_tv,
        jenis: 'reconnect',
        keterangan: 'TV tersambung kembali',
      })
    }
  } catch (err) {
    console.error(err)
  }

  // Ping berkala supaya koneksi tidak diputus perantara
  const ping = setInterval(() => res.write(': ping\n\n'), 25000)

  req.on('close', async () => {
    clearInterval(ping)
    if (!lepaskan(tv.id_tv, res)) return

    try {
      await pool.query(
        "UPDATE tv SET status_koneksi = 'offline', last_seen_at = ? WHERE id_tv = ?",
        [new Date(), tv.id_tv]
      )

      const aktif = await ambilSesiAktifTv(tv.id_tv)
      if (aktif) {
        await pool.query(
          "UPDATE tv_tujuan SET status_sinkronisasi = 'terputus' WHERE id_playback = ? AND id_tv = ?",
          [aktif.id_playback, tv.id_tv]
        )
        await catatRiwayat({
          idPlayback: aktif.id_playback,
          idTv: tv.id_tv,
          jenis: 'disconnect',
          keterangan: 'Koneksi TV terputus',
        })
      }
    } catch (err) {
      console.error(err)
    }
  })
})

export default router