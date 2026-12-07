import { request } from './api'

function petakanSesi(s) {
  return {
    id: s.id_playback,
    playlistNama: s.nama_playlist,
    admin: s.nama_admin,
    status: s.status, // 'tayang' atau 'selesai'
    mulai: s.waktu_mulai,
    selesai: s.waktu_selesai,
    detik: s.durasi_detik,
    jumlahTv: s.jumlah_tv,
    jumlahTerputus: s.jumlah_terputus,
  }
}

// Daftar siaran dengan filter dan paginasi dari server
export async function getRiwayat({
  halaman = 1,
  batas = 10,
  cari = '',
  tanggal = '',
  status = 'semua',
  idTv = 'semua',
} = {}) {
  const query = new URLSearchParams({ halaman, batas })

  if (cari) query.set('cari', cari)
  if (tanggal) query.set('tanggal', tanggal)
  if (status !== 'semua') query.set('status', status)
  if (idTv !== 'semua') query.set('id_tv', idTv)

  const hasil = await request(`/riwayat/sesi?${query}`)

  return {
    data: hasil.data.map(petakanSesi),
    total: hasil.total,
    ringkasan: {
      siaranHariIni: hasil.ringkasan.siaran_hari_ini,
      durasiHariIni: hasil.ringkasan.durasi_hari_ini,
      sedangTayang: hasil.ringkasan.sedang_tayang,
    },
  }
}

// Detail satu siaran: info, TV yang ikut, dan kronologi kejadian
export async function getDetailRiwayat(id) {
  const { data } = await request(`/riwayat/sesi/${id}`)

  return {
    ...petakanSesi(data),
    tv: data.tv.map((t) => ({
      id: t.id_tv,
      nama: t.nama_tv,
      terputus: t.jumlah_terputus,
    })),
    kejadian: data.kejadian.map((k) => ({
      id: k.id_riwayat,
      jenis: k.jenis,
      waktu: k.waktu,
      namaTv: k.nama_tv,
      konten: k.konten_tayang,
    })),
  }
}