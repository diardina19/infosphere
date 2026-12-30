import nodemailer from 'nodemailer'

function escapeHtml(teks) {
  return String(teks)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buatTransporter() {
  const host = process.env.SMTP_HOST
  const port = Number(process.env.SMTP_PORT || 587)
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS

  if (!host || !user || !pass) {
    return null
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  })
}

export async function kirimUndanganAdmin({ nama_admin, email, password, inviteToken, asalUrl }) {
  const transporter = buatTransporter()
  if (!transporter) {
    console.warn('SMTP belum dikonfigurasi. Email undangan admin tidak dikirim.')
    return { terkirim: false, alasan: 'SMTP belum dikonfigurasi.' }
  }

  // Alamat dasar diambil dari alamat yang dipakai admin saat mengirim undangan.
  // APP_LOGIN_URL (opsional) menimpa kalau diisi.
  const baseLoginUrl =
    process.env.APP_LOGIN_URL ||
    `${(asalUrl || 'http://localhost:3000').replace(/\/+$/, '')}/login`
  const loginUrl = inviteToken
    ? `${baseLoginUrl}${baseLoginUrl.includes('?') ? '&' : '?'}invite=${encodeURIComponent(inviteToken)}`
    : baseLoginUrl
  const pengirim = process.env.SMTP_FROM || `InfoSphere <${process.env.SMTP_USER}>`

  const teks = [
    `Halo ${nama_admin},`,
    '',
    'Anda diundang menjadi Administrator di InfoSphere.',
    'Berikut detail akun Anda untuk masuk ke sistem:',
    '',
    `Email    : ${email}`,
    `Password : ${password}`,
    `Login    : ${loginUrl}`,
    '',
    'Catatan: Link undangan ini hanya berlaku selama 3 hari.',
    'Demi keamanan, segera ubah password Anda setelah login pertama kali.',
    '',
    'Terima kasih,',
    'Tim InfoSphere',
  ].join('\n')

  const html = `
    <div style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6; max-width: 520px;">
      <h2 style="color: #003566; margin-bottom: 8px;">Undangan Admin InfoSphere</h2>
      <p>Halo <strong>${escapeHtml(nama_admin)}</strong>,</p>
      <p>Anda telah ditambahkan sebagai Administrator di <strong>InfoSphere</strong>. Gunakan detail berikut untuk masuk ke sistem:</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p style="margin: 4px 0;"><strong>Password Awal:</strong> <code>${escapeHtml(password)}</code></p>
        <p style="margin: 4px 0;"><strong>Link Login:</strong> <a href="${escapeHtml(loginUrl)}">${escapeHtml(loginUrl)}</a></p>
      </div>
      <p style="font-size: 13px; color: #b45309; margin-bottom: 6px;"><strong>Catatan:</strong> Link undangan ini hanya berlaku selama <strong>3 hari</strong>.</p>
      <p style="font-size: 13px; color: #64748b;">Demi keamanan akun, segera ubah password Anda setelah login pertama kali melalui menu <strong>Kelola Admin</strong>.</p>
    </div>
  `

  await transporter.sendMail({
    from: pengirim,
    to: email,
    subject: 'Undangan Menjadi Admin InfoSphere',
    text: teks,
    html,
  })

  return { terkirim: true }
}

export async function kirimOtpResetPassword({ nama_admin, email, otp }) {
  const transporter = buatTransporter()
  if (!transporter) {
    console.warn('SMTP belum dikonfigurasi. Kode OTP tidak dapat dikirim.')
    return { terkirim: false, alasan: 'SMTP belum dikonfigurasi.' }
  }

  const pengirim = process.env.SMTP_FROM || `InfoSphere <${process.env.SMTP_USER}>`

  const teks = [
    `Halo ${nama_admin},`,
    '',
    'Kami menerima permintaan untuk mengatur ulang kata sandi akun Admin InfoSphere Anda.',
    '',
    `Kode OTP Anda: ${otp}`,
    '',
    'Kode ini berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.',
    'Jika Anda tidak meminta reset kata sandi, abaikan email ini.',
    '',
    'Terima kasih,',
    'Tim InfoSphere',
  ].join('\n')

  const html = `
    <div style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6; max-width: 520px;">
      <h2 style="color: #003566; margin-bottom: 8px;">Kode OTP Reset Kata Sandi</h2>
      <p>Halo <strong>${escapeHtml(nama_admin)}</strong>,</p>
      <p>Kami menerima permintaan untuk mengatur ulang kata sandi akun Admin <strong>InfoSphere</strong> Anda. Masukkan kode OTP berikut:</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0; text-align: center;">
        <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #003566; font-family: monospace;">${escapeHtml(otp)}</span>
      </div>
      <p style="font-size: 13px; color: #b45309; margin-bottom: 6px;">Kode ini berlaku selama <strong>10 menit</strong>. Jangan bagikan kepada siapa pun.</p>
      <p style="font-size: 13px; color: #64748b;">Jika Anda tidak merasa meminta reset kata sandi, silakan abaikan email ini.</p>
    </div>
  `

  await transporter.sendMail({
    from: pengirim,
    to: email,
    subject: 'Kode OTP Reset Kata Sandi InfoSphere',
    text: teks,
    html,
  })

  return { terkirim: true }
}