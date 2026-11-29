export function notFound(req, res) {
  res.status(404).json({ pesan: 'Endpoint tidak ditemukan.' })
}

// Express mengenali penangan error dari jumlah parameternya (4), jadi `next` harus ada.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  console.error(err)
  const status = err.status || 500
  res.status(status).json({
    pesan: status === 500 ? 'Terjadi kesalahan pada server.' : err.message,
  })
}