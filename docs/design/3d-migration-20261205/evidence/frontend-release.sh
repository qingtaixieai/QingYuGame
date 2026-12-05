#!/usr/bin/env bash
set -eEuo pipefail
umask 077
base=/opt/qingyu
front=$base/frontend
stage=$base/releases/renderer3d-20261206-v2
backup=$base/backups/renderer3d-20261206
upload=/home/ubuntu/qingyu-renderer3d-20261206-v2.tar.gz
check_health(){ curl --max-time 8 -fsS http://127.0.0.1:18080/api/health | python3 -c 'import json,sys;assert json.load(sys.stdin)["status"]=="ok"'; }
version(){ runuser -u postgres -- psql -X -At -v ON_ERROR_STOP=1 -d worldgame -c 'select version from flyway_schema_history where success order by installed_rank desc limit 1'; }
test "$(readlink -f "$base")" = "$base"
test -d "$front" && test ! -L "$front"
exec 9>"$base/release.lock"
flock -n 9
case "${1:-}" in
inspect)
 check_health
 version
 df -Pm "$base"
 sha256sum "$front/index.html" "$base/game.jar"
 runuser -u postgres -- psql -X -At -d worldgame -c 'select (select count(*) from accounts),(select count(*) from worlds),(select count(*) from scene_documents)'
 ;;
preflight)
 test "$(version)" = 38
 test ! -e "$stage" && test ! -L "$stage"
 test ! -L "$upload"
 [[ "${2:-}" =~ ^[a-f0-9]{64}$ ]]
 printf '%s  %s\n' "$2" "$upload" | sha256sum -c
 python3 - "$upload" "$stage" <<'PY'
import sys,tarfile,pathlib,json,re,hashlib
source,dest=sys.argv[1:]
with tarfile.open(source) as tf:
 for m in tf.getmembers():
  p=pathlib.PurePosixPath(m.name)
  assert p.parts and p.parts[0]=='frontend' and not p.is_absolute() and '..' not in p.parts
  assert m.isfile() or m.isdir()
 pathlib.Path(dest).mkdir(parents=True,exist_ok=False)
 tf.extractall(dest)
root=pathlib.Path(dest)/'frontend'
manifest=json.loads((root/'renderer-assets.json').read_text())
assert manifest['buildId'] and manifest['files']
for name in manifest['files']:
 p=pathlib.PurePosixPath(name)
 assert p.parts[0]=='assets' and '..' not in p.parts and (root/name).is_file()
index=(root/'index.html').read_text()
main=re.search(r'src="(/assets/[^\"]+\.js)"',index).group(1)
assert (root/main.lstrip('/')).is_file()
checks={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file()}
(pathlib.Path(dest)/'checksums.json').write_text(json.dumps(checks))
(pathlib.Path(dest)/'main-path').write_text(main)
print('Validated',manifest['buildId'],len(checks),'frontend files')
PY
 check_health
 touch "$stage/preflight.ok"
 ;;
activate)
 test -f "$stage/preflight.ok"
 test ! -e "$backup" && test ! -L "$backup"
 test "$(version)" = 38
 check_health
 install -d -m 700 "$backup"
 cp -a "$front" "$backup/frontend"
 sha256sum "$base/game.jar" > "$backup/backend-before.sha256"
 runuser -u postgres -- pg_dump -Fc worldgame > "$backup/world.dump"
 runuser -u postgres -- pg_restore -l < "$backup/world.dump" > "$backup/world-archive.list"
 python3 - "$stage" <<'PY'
import json,hashlib,pathlib,sys
stage=pathlib.Path(sys.argv[1]);root=stage/'frontend'
for name,expected in json.loads((stage/'checksums.json').read_text()).items():assert hashlib.sha256((root/name).read_bytes()).hexdigest()==expected
PY
 replacing=0
 rollback(){ code=$?; trap - ERR; if [ "$replacing" = 1 ]; then install -m 644 "$backup/frontend/index.html" "$front/index.html.next"; mv "$front/index.html.next" "$front/index.html"; if [ -f "$backup/frontend/renderer-assets.json" ]; then install -m 644 "$backup/frontend/renderer-assets.json" "$front/renderer-assets.json.next"; mv "$front/renderer-assets.json.next" "$front/renderer-assets.json"; fi; fi; echo 'Frontend activation failed; old index restored, backend/database not rewound' >&2; exit "$code"; }
 trap rollback ERR
 cp -a "$stage/frontend/assets/." "$front/assets/"
 chmod -R a+rX "$front/assets"
 replacing=1
 install -m 644 "$stage/frontend/renderer-assets.json" "$front/renderer-assets.json.next"
 mv "$front/renderer-assets.json.next" "$front/renderer-assets.json"
 install -m 644 "$stage/frontend/index.html" "$front/index.html.next"
 mv "$front/index.html.next" "$front/index.html"
 curl --max-time 20 -fsS 'https://qingtaixieai.com/?release=renderer3d-20261206' -o "$backup/public-index.html"
 cmp "$front/index.html" "$backup/public-index.html"
 curl --max-time 20 -fsS 'https://qingtaixieai.com/renderer-assets.json?release=renderer3d-20261206' -o "$backup/public-manifest.json"
 cmp "$front/renderer-assets.json" "$backup/public-manifest.json"
 main=$(cat "$stage/main-path")
 curl --max-time 20 -fsS "https://qingtaixieai.com$main" -o "$backup/public-main.js"
 cmp "$front$main" "$backup/public-main.js"
 sha256sum -c "$backup/backend-before.sha256"
 check_health
 test "$(version)" = 38
 trap - ERR
 touch "$stage/activated.ok"
 printf 'Frontend activated; shared backend unchanged; build: '
 python3 -c 'import json;print(json.load(open("/opt/qingyu/frontend/renderer-assets.json"))["buildId"])'
 ;;
*) echo 'Expected inspect, preflight or activate' >&2; exit 2;;
esac
