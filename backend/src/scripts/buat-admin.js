import 'dotenv/config'
import bcrypt from 'bcryptjs'
import pool from '../config/database.js'

const [nama, email, password] = process.argv.slice(2)

if (!nama || !email || !password) {
  console.log('Pemakaian: node src/scripts/buat-admin.js "Nama" email password')
  process.exit(1)
}

try {
  const hash = await bcrypt.hash(password, 10)
  await pool.query(
    'INSERT INTO admin (nama_admin, email, password) VALUES (?, ?, ?)',
    [nama, email, hash]
  )
  console.log('Admin berhasil dibuat.')
} catch (err) {
  console.error('Gagal membuat admin:', err.message)
} finally {
  await pool.end()
}