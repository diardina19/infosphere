const MAKS_GAGAL = 5
const JEDA_MS = 15 * 60 * 1000

// kunci (alamat perangkat + email) -> { gagal, terakhir }
const percobaan = new Map()

export function batasLogin(req, res, next) {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const kunci = `${req.ip}|${email}`
  const sekarang = Date.now()
  const data = percobaan.get(kunci)

  // Hitungan lama yang sudah lewat jeda dibuang
  if (data && sekarang - data.terakhir > JEDA_MS) {
    percobaan.delete(kunci)
  } else if (data && data.gagal >= MAKS_GAGAL) {
    const menit = Math.ceil((JEDA_MS - (sekarang - data.terakhir)) / 60000)
    return res.status(429).json({
      pesan: `Terlalu banyak percobaan login yang gagal. Coba lagi dalam ${menit} menit.`,
    })
  }

  res.on('finish', () => {
    if (res.statusCode === 401) {
      const lama = percobaan.get(kunci) || { gagal: 0 }
      percobaan.set(kunci, { gagal: lama.gagal + 1, terakhir: Date.now() })
    } else if (res.statusCode === 200) {
      percobaan.delete(kunci)
    }
  })

  next()
}