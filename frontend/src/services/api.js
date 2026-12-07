const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

// Alamat server tanpa /api, dipakai untuk file video (/uploads/...)
export const SERVER_URL = API_URL.replace(/\/api\/?$/, '')

// Kunci yang sama dengan yang dipakai adminService.js
const KUNCI_TOKEN = 'infosphere_token'
const KUNCI_ADMIN = 'infosphere_current_admin'

export async function request(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = localStorage.getItem(KUNCI_TOKEN)
  const adalahFormData = body instanceof FormData

  if (token) headers.Authorization = `Bearer ${token}`
  // Untuk FormData, biarkan browser yang mengisi Content-Type
  if (body !== undefined && !adalahFormData) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : adalahFormData ? body : JSON.stringify(body),
    })
  } catch {
    throw new Error('Server backend belum aktif.')
  }

  const json = await res.json().catch(() => ({}))

  // Token tidak ada atau kedaluwarsa: hapus sesi dan kembali ke halaman login
  if (res.status === 401) {
    localStorage.removeItem(KUNCI_TOKEN)
    localStorage.removeItem(KUNCI_ADMIN)
    window.location.href = '/login'
    throw new Error(json.pesan || 'Sesi berakhir. Silakan login kembali.')
  }

  if (!res.ok) {
    const err = new Error(json.pesan || 'Terjadi kesalahan pada server.')
    err.status = res.status
    throw err
  }

  return json
}