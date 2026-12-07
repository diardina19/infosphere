import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import HasilBadge from './HasilBadge'
import { getDetailRiwayat } from '../services/riwayatService'
import { formatDurasi, formatWaktu } from '../utils/format'

const LABEL_KEJADIAN = {
  play: 'Siaran dimulai',
  stop: 'Siaran dihentikan',
  disconnect: 'TV terputus',
  reconnect: 'TV tersambung kembali',
  sync: 'Sinkronisasi',
  error: 'Terjadi error',
}

export default function RiwayatDetailModal({ idPlayback, onClose }) {
  const [detail, setDetail] = useState(null)
  const [pesanError, setPesanError] = useState('')

  useEffect(() => {
    let batal = false

    getDetailRiwayat(idPlayback)
      .then((data) => {
        if (!batal) setDetail(data)
      })
      .catch((err) => {
        if (!batal) setPesanError(err.message)
      })

    return () => {
      batal = true
    }
  }, [idPlayback])

  const info = detail
    ? [
        ['Playlist', detail.playlistNama],
        ['Dijalankan oleh', detail.admin ?? '-'],
        ['Mulai', formatWaktu(detail.mulai)],
        ['Selesai', detail.selesai ? formatWaktu(detail.selesai) : 'Masih berjalan'],
        ['Durasi tayang', formatDurasi(detail.detik)],
      ]
    : []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h3 className="text-card font-semibold text-ink">Detail siaran</h3>
            {detail && <HasilBadge hasil={detail.status} />}
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>

        {pesanError && <p className="text-body text-danger">{pesanError}</p>}
        {!detail && !pesanError && <p className="text-body text-muted">Memuat data...</p>}

        {detail && (
          <>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
              {info.map(([label, nilai]) => (
                <div key={label}>
                  <dt className="text-caption text-muted">{label}</dt>
                  <dd className="text-body font-medium text-ink">{nilai}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5">
              <p className="mb-2 text-body font-semibold text-ink">
                TV yang menayangkan ({detail.tv.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {detail.tv.map((t) => (
                  <span
                    key={t.id}
                    className={`rounded-full px-2.5 py-0.5 text-caption font-medium ${
                      t.terputus > 0 ? 'bg-danger/10 text-danger' : 'bg-tint text-primary'
                    }`}
                  >
                    {t.nama}
                    {t.terputus > 0 && ` · terputus ${t.terputus}x`}
                  </span>
                ))}
                {detail.tv.length === 0 && (
                  <p className="text-body text-muted">Data TV tidak tersedia.</p>
                )}
              </div>
            </div>

            <div className="mt-5">
              <p className="mb-2 text-body font-semibold text-ink">Kronologi</p>
              <div className="overflow-hidden rounded-lg border border-line">
                {detail.kejadian.map((k) => (
                  <div
                    key={k.id}
                    className="flex items-start justify-between gap-3 border-b border-line px-3 py-2 last:border-b-0"
                  >
                    <div>
                      <p className="text-body text-ink">
                        {LABEL_KEJADIAN[k.jenis] ?? k.jenis}
                        {k.namaTv && <span className="text-muted"> · {k.namaTv}</span>}
                      </p>
                      {k.konten && (
                        <p className="text-caption text-muted">Konten: {k.konten}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-caption text-muted">{formatWaktu(k.waktu)}</span>
                  </div>
                ))}
                {detail.kejadian.length === 0 && (
                  <p className="px-3 py-4 text-center text-body text-muted">Belum ada kejadian.</p>
                )}
              </div>
            </div>
          </>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-line px-4 text-body font-semibold text-ink hover:bg-surface"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}