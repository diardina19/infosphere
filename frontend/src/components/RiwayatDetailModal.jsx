import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import HasilBadge from './HasilBadge'
import { getDetailRiwayat } from '../services/riwayatService'
import { formatDurasi, formatWaktu } from '../utils/format'

const KEJADIAN = {
  play: { label: 'Siaran dimulai', titik: 'bg-success' },
  stop: { label: 'Siaran dihentikan', titik: 'bg-muted' },
  disconnect: { label: 'TV terputus', titik: 'bg-danger' },
  reconnect: { label: 'TV tersambung kembali', titik: 'bg-primary' },
  sync: { label: 'Sinkronisasi', titik: 'bg-primary' },
  error: { label: 'Terjadi error', titik: 'bg-danger' },
}

function jam(waktu) {
  return new Date(waktu).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function Ringkas({ label, nilai, kelas = 'text-ink' }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2.5">
      <p className="text-caption text-muted">{label}</p>
      <p className={`mt-0.5 text-body font-semibold ${kelas}`}>{nilai}</p>
    </div>
  )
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

  useEffect(() => {
    const tekan = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', tekan)
    return () => document.removeEventListener('keydown', tekan)
  }, [onClose])

  const adaGangguan = detail && detail.gangguan.jumlah > 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h3 className="text-card font-semibold text-ink">Detail siaran</h3>
              {detail && <HasilBadge hasil={detail.status} />}
            </div>
            {detail && (
              <p className="mt-1 truncate text-body text-muted">
                {detail.playlistNama} · dijalankan oleh {detail.admin ?? '-'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="cursor-pointer rounded-md p-1 text-muted hover:bg-surface hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        {pesanError && <p className="mt-4 text-body text-danger">{pesanError}</p>}
        {!detail && !pesanError && <p className="mt-4 text-body text-muted">Memuat data...</p>}

        {detail && (
          <>
            <div className="mt-5 grid grid-cols-3 gap-3">
              <Ringkas label="Durasi tayang" nilai={formatDurasi(detail.detik)} />
              <Ringkas label="Jumlah TV" nilai={`${detail.tv.length} TV`} />
              <Ringkas
                label="Gangguan"
                nilai={
                  adaGangguan
                    ? `${detail.gangguan.jumlah}x · ${formatDurasi(detail.gangguan.lama)}`
                    : 'Tidak ada'
                }
                kelas={adaGangguan ? 'text-danger' : 'text-success'}
              />
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
              <div>
                <dt className="text-caption text-muted">Mulai</dt>
                <dd className="text-body font-medium text-ink">{formatWaktu(detail.mulai)}</dd>
              </div>
              <div>
                <dt className="text-caption text-muted">Selesai</dt>
                <dd className="text-body font-medium text-ink">
                  {detail.selesai ? formatWaktu(detail.selesai) : 'Masih berjalan'}
                </dd>
              </div>
            </dl>

            <div className="mt-6">
              <p className="mb-2 text-body font-semibold text-ink">TV yang menayangkan</p>
              <div className="overflow-hidden rounded-lg border border-line">
                {detail.tv.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 border-b border-line px-3 py-2 last:border-b-0"
                  >
                    <span className="text-body text-ink">{t.nama}</span>
                    {t.terputus > 0 ? (
                      <span className="text-caption text-danger">
                        Terputus {t.terputus}x · total {formatDurasi(t.lamaTerputus)}
                        {t.masihTerputus && ' · belum tersambung kembali'}
                      </span>
                    ) : (
                      <span className="text-caption text-success">Stabil</span>
                    )}
                  </div>
                ))}
                {detail.tv.length === 0 && (
                  <p className="px-3 py-4 text-center text-body text-muted">
                    Data TV tidak tersedia.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6">
              <p className="mb-3 text-body font-semibold text-ink">Kronologi</p>

              {detail.kejadian.length === 0 ? (
                <p className="text-body text-muted">Belum ada kejadian.</p>
              ) : (
                <ol className="ml-1.5 border-l border-line">
                  {detail.kejadian.map((k) => {
                    const gaya = KEJADIAN[k.jenis] ?? { label: k.jenis, titik: 'bg-muted' }

                    return (
                      <li key={k.id} className="relative pb-4 pl-5 last:pb-0">
                        <span
                          className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${gaya.titik}`}
                        />
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-body text-ink">
                              {gaya.label}
                              {k.namaTv && <span className="text-muted"> · {k.namaTv}</span>}
                              {k.lama !== null && (
                                <span className="text-muted"> · terputus {formatDurasi(k.lama)}</span>
                              )}
                            </p>
                            {k.alasan && (
                              <p className="text-caption text-muted">{k.alasan}</p>
                            )}
                            {k.konten && (
                              <p className="text-caption text-muted">Konten: {k.konten}</p>
                            )}
                          </div>
                          <span className="shrink-0 font-mono text-caption text-muted">
                            {jam(k.waktu)}
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>
          </>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-lg border border-line px-4 text-body font-semibold text-ink hover:bg-surface"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}