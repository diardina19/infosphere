import { useEffect, useRef, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
const SERVER_URL = API_URL.replace(/\/api\/?$/, '')

// Menentukan konten dan detik awal dari waktu mulai sesi (playlist diputar berulang)
function hitungPosisi(sesi) {
  const total = sesi.konten.reduce((jumlah, k) => jumlah + Number(k.durasi), 0)
  if (total <= 0) return null

  const sekarangServer = Date.now() + sesi.selisih
  const berjalan = Math.max(0, (sekarangServer - new Date(sesi.waktu_mulai).getTime()) / 1000)

  let sisa = berjalan % total
  for (let i = 0; i < sesi.konten.length; i++) {
    const durasi = Number(sesi.konten[i].durasi)
    if (sisa < durasi) return { index: i, mulaiDetik: sisa }
    sisa -= durasi
  }
  return { index: 0, mulaiDetik: 0 }
}

export default function Player() {
  const kode = new URLSearchParams(window.location.search).get('kode')
  const videoRef = useRef(null)

  const [status, setStatus] = useState('Menghubungkan...')
  const [sesi, setSesi] = useState(null)
  const [posisi, setPosisi] = useState(null)
  const [suaraDiblokir, setSuaraDiblokir] = useState(false)

  // Klik atau tekan tombol apa pun membuka izin suara dari browser
  useEffect(() => {
    function aktifkanSuara() {
      setSuaraDiblokir(false)
      const video = videoRef.current
      if (video) {
        video.muted = false
        video.play().catch(() => {})
      }
    }

    window.addEventListener('click', aktifkanSuara)
    window.addEventListener('keydown', aktifkanSuara)
    return () => {
      window.removeEventListener('click', aktifkanSuara)
      window.removeEventListener('keydown', aktifkanSuara)
    }
  }, [])

  useEffect(() => {
    if (!kode) {
      setStatus('Kode TV belum diisi. Buka alamat /player?kode=TV-001')
      return
    }

    const sumber = new EventSource(`${API_URL}/player/stream?kode=${encodeURIComponent(kode)}`)

    sumber.addEventListener('siap', () => setStatus('Menunggu siaran'))

    sumber.addEventListener('play', (e) => {
      const data = JSON.parse(e.data)
      // selisih jam TV dengan jam server, supaya semua TV serempak
      const baru = { ...data, selisih: data.waktu_server - Date.now() }
      const awal = hitungPosisi(baru)

      setSesi(baru)
      setPosisi((p) => (awal ? { ...awal, kunci: (p?.kunci ?? 0) + 1 } : null))
    })

    sumber.addEventListener('stop', () => {
      setSesi(null)
      setPosisi(null)
      setSuaraDiblokir(false)
      setStatus('Menunggu siaran')
    })

    sumber.onerror = () => setStatus('Koneksi terputus. Mencoba menyambung kembali...')

    return () => sumber.close()
  }, [kode])

  // Lanjut ke konten berikutnya (kembali ke awal setelah konten terakhir)
  function lanjut() {
    setPosisi((p) => {
      if (!p || !sesi) return p
      return {
        index: (p.index + 1) % sesi.konten.length,
        mulaiDetik: 0,
        kunci: p.kunci + 1,
      }
    })
  }

  function saatMetadataSiap(e) {
    const video = e.currentTarget
    if (posisi.mulaiDetik > 0 && posisi.mulaiDetik < video.duration) {
      video.currentTime = posisi.mulaiDetik
    }

    // Coba putar dengan suara dulu. Kalau diblokir browser, putar tanpa suara.
    video.muted = false
    video
      .play()
      .then(() => setSuaraDiblokir(false))
      .catch(() => {
        video.muted = true
        setSuaraDiblokir(true)
        video.play().catch(() => {})
      })
  }

  const konten = sesi && posisi ? sesi.konten[posisi.index] : null

  return (
    <div
      className={`fixed inset-0 overflow-hidden bg-black ${suaraDiblokir ? 'cursor-pointer' : 'cursor-none'}`}
    >
      {konten ? (
        <>
          <video
            ref={videoRef}
            key={posisi.kunci}
            src={`${SERVER_URL}${konten.url}`}
            className="h-full w-full object-contain"
            playsInline
            onLoadedMetadata={saatMetadataSiap}
            onEnded={lanjut}
            onError={() => setTimeout(lanjut, 3000)}
          />
          {suaraDiblokir && (
            <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded bg-black/60 px-3 py-1 text-sm text-gray-200">
              Klik layar untuk mengaktifkan suara
            </p>
          )}
        </>
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <p className="text-lg text-gray-400">{status}</p>
        </div>
      )}
    </div>
  )
}