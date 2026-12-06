import { request, SERVER_URL } from './api'

// Bentuk konten yang dipakai halaman Playback
function petakanKonten(k) {
  return {
    id: k.id_konten,
    judul: k.judul_konten,
    detik: Number(k.durasi),
    url: `${SERVER_URL}${k.url ?? k.lokasi_file}`,
  }
}

// Sesi dari backend menjadi { idPlayback, playlistId, tvIds, mulai }.
// "mulai" sudah dikoreksi dengan selisih jam server dan jam browser.
function petakanSesi(sesi, playlistId) {
  const selisih = sesi.waktu_server - Date.now()
  return {
    idPlayback: sesi.id_playback,
    playlistId: sesi.id_playlist ?? playlistId,
    tvIds: sesi.tv.map((t) => t.id_tv),
    mulai: new Date(sesi.waktu_mulai).getTime() - selisih,
  }
}

export async function getDaftarTv() {
  const { data } = await request('/tv')
  return data.map((t) => ({
    id: t.id_tv,
    nama: t.nama_tv,
    ip: t.ip_address,
    online: t.status_koneksi === 'online',
  }))
}

// Daftar playlist beserta isi kontennya (berurutan)
export async function getDaftarPlaylist() {
  const { data } = await request('/playlist')
  return Promise.all(
    data.map(async (p) => {
      const detail = await request(`/playlist/${p.id_playlist}`)
      return {
        id: p.id_playlist,
        nama: p.nama_playlist,
        konten: detail.data.konten.map(petakanKonten),
      }
    })
  )
}

export async function getPlayback() {
  const { data } = await request('/playback/aktif')
  return data.length > 0 ? petakanSesi(data[0]) : null
}

export async function hentikanPlayback() {
  const { data } = await request('/playback/aktif')
  for (const sesi of data) {
    await request(`/playback/${sesi.id_playback}/stop`, { method: 'POST' })
  }
}

export async function mulaiPlayback(playlistId, tvIds) {
  // Satu TV hanya boleh di satu sesi, jadi siaran yang berjalan dihentikan dulu
  await hentikanPlayback()

  const { data } = await request('/playback/play', {
    method: 'POST',
    body: { id_playlist: playlistId, id_tv: tvIds },
  })
  return petakanSesi(data, playlistId)
}