-- InfoSphere - skema database (MySQL 8.x, InnoDB, utf8mb4)
-- Jalankan di HeidiSQL pada database "infosphere" yang sudah dibuat.

USE infosphere;

-- 1. ADMIN
CREATE TABLE admin (
  id_admin     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama_admin   VARCHAR(100) NOT NULL,
  email        VARCHAR(150) NOT NULL,
  password     VARCHAR(255) NOT NULL,
  status_admin ENUM('aktif','nonaktif') NOT NULL DEFAULT 'aktif',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_admin),
  UNIQUE KEY uq_admin_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. TV
CREATE TABLE tv (
  id_tv          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  kode_tv        VARCHAR(30)  NOT NULL,
  nama_tv        VARCHAR(100) NOT NULL,
  lokasi_tv      VARCHAR(150) NOT NULL,
  ip_address     VARCHAR(45)  NULL,
  status_koneksi ENUM('online','offline') NOT NULL DEFAULT 'offline',
  last_seen_at   DATETIME NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_tv),
  UNIQUE KEY uq_tv_kode (kode_tv)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. KONTEN
CREATE TABLE konten (
  id_konten    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  judul_konten VARCHAR(150) NOT NULL,
  nama_file    VARCHAR(255) NOT NULL,
  lokasi_file  VARCHAR(500) NOT NULL,
  durasi       INT UNSIGNED NOT NULL COMMENT 'dalam detik',
  ukuran_file  BIGINT UNSIGNED NULL COMMENT 'dalam byte',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_konten)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. PLAYLIST
CREATE TABLE playlist (
  id_playlist   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama_playlist VARCHAR(150) NOT NULL,
  deskripsi     TEXT NULL,
  id_admin      INT UNSIGNED NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_playlist),
  CONSTRAINT fk_playlist_admin FOREIGN KEY (id_admin)
    REFERENCES admin (id_admin) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. ITEM_PLAYLIST
CREATE TABLE item_playlist (
  id_item_playlist INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_playlist      INT UNSIGNED NOT NULL,
  id_konten        INT UNSIGNED NOT NULL,
  urutan           INT UNSIGNED NOT NULL COMMENT 'mulai dari 1',
  PRIMARY KEY (id_item_playlist),
  UNIQUE KEY uq_item_playlist_urutan (id_playlist, urutan),
  UNIQUE KEY uq_item_playlist_konten (id_playlist, id_konten),
  CONSTRAINT fk_item_playlist FOREIGN KEY (id_playlist)
    REFERENCES playlist (id_playlist) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_item_konten FOREIGN KEY (id_konten)
    REFERENCES konten (id_konten) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. PLAYBACK (sesi pemutaran playlist)
CREATE TABLE playback (
  id_playback     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_playlist     INT UNSIGNED NOT NULL,
  id_admin        INT UNSIGNED NOT NULL,
  waktu_mulai     DATETIME(3) NULL,
  waktu_selesai   DATETIME(3) NULL,
  status_playback ENUM('menunggu','berjalan','berhenti') NOT NULL DEFAULT 'menunggu',
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_playback),
  CONSTRAINT fk_playback_playlist FOREIGN KEY (id_playlist)
    REFERENCES playlist (id_playlist) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_playback_admin FOREIGN KEY (id_admin)
    REFERENCES admin (id_admin) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. TV_TUJUAN
CREATE TABLE tv_tujuan (
  id_tv_tujuan        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_playback         INT UNSIGNED NOT NULL,
  id_tv               INT UNSIGNED NOT NULL,
  status_sinkronisasi ENUM('menunggu','tersinkron','terputus') NOT NULL DEFAULT 'menunggu',
  last_sync_at        DATETIME NULL,
  PRIMARY KEY (id_tv_tujuan),
  UNIQUE KEY uq_tv_tujuan (id_playback, id_tv),
  CONSTRAINT fk_tujuan_playback FOREIGN KEY (id_playback)
    REFERENCES playback (id_playback) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_tujuan_tv FOREIGN KEY (id_tv)
    REFERENCES tv (id_tv) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. RIWAYAT_PLAYBACK
CREATE TABLE riwayat_playback (
  id_riwayat      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_playback     INT UNSIGNED NOT NULL,
  id_tv           INT UNSIGNED NULL,
  id_admin        INT UNSIGNED NULL,
  judul_konten    VARCHAR(150) NULL COMMENT 'salinan judul konten saat aktivitas, bukan FK',
  jenis_aktivitas ENUM('play','stop','disconnect','reconnect','sync','error') NOT NULL,
  waktu_aktivitas DATETIME(3) NOT NULL,
  keterangan      TEXT NULL,
  PRIMARY KEY (id_riwayat),
  KEY idx_riwayat_waktu (waktu_aktivitas),
  CONSTRAINT fk_riwayat_playback FOREIGN KEY (id_playback)
    REFERENCES playback (id_playback) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_riwayat_tv FOREIGN KEY (id_tv)
    REFERENCES tv (id_tv) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_riwayat_admin FOREIGN KEY (id_admin)
    REFERENCES admin (id_admin) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. PASSWORD_RESET_TOKEN
CREATE TABLE password_reset_token (
  id_reset   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_admin   INT UNSIGNED NOT NULL,
  token_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_reset),
  CONSTRAINT fk_reset_admin FOREIGN KEY (id_admin)
    REFERENCES admin (id_admin) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
