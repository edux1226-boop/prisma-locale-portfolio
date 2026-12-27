#!/usr/bin/env bash
# Copia di sicurezza del database e, se sono su disco, delle fotografie.
# Uso: npm run backup            BACKUP_DIR e BACKUP_KEEP_DAYS cambiano cartella e durata.
# Ripristino: vedi README, «Copie di sicurezza».
set -euo pipefail
cd "$(dirname "$0")/.."
read_env() { node -e "import('./scripts/env.mjs').then((m) => console.log(process.env['$1'] || (process.argv[1] === 'need' ? m.need('$1') : process.argv[1])))" "$2"; }
db=$(read_env DATABASE_ADMIN_URL need)
dir=$(read_env BACKUP_DIR ./.data/backup)
keep=$(read_env BACKUP_KEEP_DAYS 30)
driver=$(read_env STORAGE_DRIVER local)
media=$(read_env STORAGE_DIR ./.data/media)
stamp=$(date -u +%Y%m%d-%H%M%S)
umask 077
mkdir -p "$dir"

# Si scrive su un nome provvisorio: una copia interrotta non sembra mai buona.
pg_dump --format=custom --no-owner --no-privileges --file="$dir/db-$stamp.part" "$db"
pg_restore --list "$dir/db-$stamp.part" >/dev/null
mv "$dir/db-$stamp.part" "$dir/db-$stamp.dump"
echo "database: $dir/db-$stamp.dump"
if [ "$driver" = local ] && [ -d "$media" ]; then
  tar -czf "$dir/media-$stamp.part" -C "$media" .
  mv "$dir/media-$stamp.part" "$dir/media-$stamp.tar.gz"
  echo "fotografie: $dir/media-$stamp.tar.gz"
fi
find "$dir" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'media-*.tar.gz' -o -name '*.part' \) -mtime +"$keep" -delete
