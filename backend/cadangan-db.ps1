# Sesuaikan dua baris ini dengan komputer server
$mysqldump = "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqldump.exe"
$folder = "C:\InfoSphere-cadangan"

New-Item -ItemType Directory -Force $folder | Out-Null

$file = Join-Path $folder ("infosphere-" + (Get-Date -Format "yyyy-MM-dd") + ".sql")

# Jika MySQL memakai password, simpan di file mysql.cnf (berisi [client], user, password)
# lalu tambahkan: "--defaults-extra-file=$folder\mysql.cnf"
& $mysqldump -u root infosphere --result-file=$file

# Hapus cadangan yang lebih dari 14 hari
Get-ChildItem $folder -Filter *.sql |
  Where-Object LastWriteTime -lt (Get-Date).AddDays(-14) |
  Remove-Item