#!/usr/bin/env bash
set -eEuo pipefail
umask 077
base=/opt/qingyu
release=$base/releases/polish-20261202
backup=$base/backups/polish-20261202-attempt2
upload=/home/ubuntu/qingyu-polish-20261202.tar.gz
stage=qingyu_polish_preflight_20261202
stage_unit=qingyu-polish-preflight-20261202
stage_jar=$base/polish-preflight-20261202.jar
config=/www/server/panel/vhost/nginx/qingyu.conf
db(){ local database=$1; shift; runuser -u postgres -- psql -X -q -A -t -v ON_ERROR_STOP=1 -d "$database" "$@"; }
version(){ db "$1" -c 'select version from flyway_schema_history where success order by installed_rank desc limit 1'; }
counts(){ db "$1" -c 'select (select count(*) from accounts),(select count(*) from worlds),(select count(*) from scene_documents)'; }
healthy(){ local port=${1:-18080}; for attempt in {1..60}; do if curl --max-time 2 -fsS "http://127.0.0.1:$port/api/health" | grep -q '"ok"'; then return 0; fi; sleep 1; done; return 1; }
case "$1" in
preflight)
 test "$(version worldgame)" = 38
 test ! -L "$release" && test ! -e "$release/preflight.ok" && test ! -e "$stage_jar" && test ! -L "$stage_jar"
 printf '%s  %s\n' "$2" "$upload" | sha256sum -c
 python3 - "$upload" <<'PY'
import sys,tarfile,pathlib,zipfile,io,re
with tarfile.open(sys.argv[1]) as archive:
 for m in archive.getmembers():
  p=pathlib.PurePosixPath(m.name)
  assert not p.is_absolute() and '..' not in p.parts
  assert (m.isfile() or m.isdir()) and not (m.issym() or m.islnk())
  assert m.name=='game.jar' or p.parts[0]=='frontend'
 jar=archive.extractfile('game.jar').read()
 with zipfile.ZipFile(io.BytesIO(jar)) as z:
  versions=sorted(int(re.search(r'/V(\d+)__',n)[1]) for n in z.namelist() if re.search(r'/V\d+__.*\.sql$',n))
  assert versions==list(range(1,39)),versions
  assert 'BOOT-INF/classes/game/world/SceneResourceLayout.class' in z.namelist()
PY
 install -d -m 700 "$release"
 tar --no-same-owner -xzf "$upload" -C "$release"
 test -s "$release/game.jar" && test -s "$release/frontend/index.html"
 created=0
 cleanup(){ systemctl stop "$stage_unit" 2>/dev/null || true; systemctl reset-failed "$stage_unit" 2>/dev/null || true; if [ "$created" = 1 ]; then test "$stage" = qingyu_polish_preflight_20261202; runuser -u postgres -- dropdb --force "$stage"; fi; rm -f -- "$stage_jar"; }
 trap cleanup EXIT
 runuser -u postgres -- createdb -O worldgame "$stage"
 created=1
 runuser -u postgres -- pg_dump --format=custom worldgame > "$release/preflight.dump"
 runuser -u postgres -- pg_restore --exit-on-error -d "$stage" < "$release/preflight.dump"
 before=$(counts "$stage")
 install -m 644 "$release/game.jar" "$stage_jar"
 systemd-run --quiet --unit="$stage_unit" --property=User=qingyu --property=Group=qingyu --property=EnvironmentFile="$base/runtime.env" --property=WorkingDirectory="$base" \
  /usr/bin/java -Xms64m -Xmx256m -jar "$stage_jar" --server.port=18086 --server.address=127.0.0.1 "--spring.datasource.url=jdbc:postgresql://127.0.0.1:5432/$stage" --app.secure-cookie=false
 healthy 18086
 test "$(version "$stage")" = 38
 test "$before" = "$(counts "$stage")"
 sha256sum "$release/game.jar" "$release/frontend/index.html" > "$release/preflight.ok"
 echo "Clone startup passed; accounts|worlds|scenes=$before; V38 unchanged"
 ;;
activate)
 exec 9>"$base/release.lock"; flock -n 9
 test ! -e "$backup" && test ! -L "$backup"; test "$(version worldgame)" = 38
 sha256sum -c "$release/preflight.ok"
 systemctl is-active --quiet qingyu
 install -d -m 700 "$backup"
 cp -a "$base/frontend" "$backup/frontend"
 install -m 600 "$base/game.jar" "$backup/game.jar"
 cp -p "$config" "$backup/nginx.conf"
 gate=0
 replacing=0
 rollback(){ code=$?; trap - ERR; set +e; if [ "$replacing" = 1 ]; then systemctl stop qingyu || true; install -m 644 "$backup/game.jar" "$base/game.jar"; cp -a "$backup/frontend/." "$base/frontend/"; fi; systemctl start qingyu; if ! healthy; then echo "ERROR: rollback backend health failed" >&2; fi; if [ "$gate" = 1 ]; then cp -p "$backup/nginx.conf" "$config"; nginx -t && systemctl reload nginx; fi; echo 'Rollback attempted; inspect health/config status above; database not rewound'; exit "$code"; }
 trap rollback ERR
 gate=1
 python3 - "$config" <<'PY'
import pathlib,re,sys
p=pathlib.Path(sys.argv[1]);s=p.read_text()
for pattern in (r'(^\s*location\s+/api/\s*\{)',r'(^\s*location\s+=\s*/ws\s*\{)'):
 s,n=re.subn(pattern,r'\1\n        return 503;',s,flags=re.M);assert n==1,(pattern,n)
p.write_text(s)
PY
 nginx -t; systemctl reload nginx
 gate_status=
 for check in {1..8}; do
  gate_status=$(curl --max-time 3 -sS --resolve qingtaixieai.com:443:127.0.0.1 -o /dev/null -w '%{http_code}' https://qingtaixieai.com/api/health || true)
  if [ "$gate_status" = 503 ]; then break; fi
  sleep 1
 done
 test "$gate_status" = 503
 systemctl stop qingyu
 before=$(counts worldgame)
 world_hash=$(db worldgame -c 'select md5(document) from worlds where id=1')
 runuser -u postgres -- pg_dump --format=custom --create worldgame > "$backup/world.dump"
 test -s "$backup/world.dump"
 pg_restore --list "$backup/world.dump" > "$backup/world-archive.list"
 replacing=1
 install -m 644 "$release/game.jar" "$base/game.jar"
 cp -a "$release/frontend/assets/." "$base/frontend/assets/"
 chmod -R a+rX "$base/frontend/assets"
 systemctl start qingyu; healthy
 test "$(version worldgame)" = 38
 test "$before" = "$(counts worldgame)"
 test "$world_hash" = "$(db worldgame -c 'select md5(document) from worlds where id=1')"
 install -m 644 "$release/frontend/index.html" "$base/frontend/index.html.next"
 mv "$base/frontend/index.html.next" "$base/frontend/index.html"
 cp -p "$backup/nginx.conf" "$config"; nginx -t; systemctl reload nginx
 trap - ERR
 echo "Activated; accounts|worlds|scenes=$before; V38 unchanged; backup=$backup"
 sha256sum "$base/game.jar" "$base/frontend/index.html"
 ;;
*) exit 2;;
esac
