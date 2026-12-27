#!/usr/bin/env bash
# Postavlja stalni skupljac na prazan Ubuntu 24.04 ili Debian 12+. Pokrece se kao root; ponovno pokretanje nadogradjuje.
#   bash posluzitelj.sh [grana]
# Kod: /opt/ductura (vlasnik root). Podaci: /var/lib/ductura/podaci (korisnik ductura). Nista ne slusa na mrezi.
set -euo pipefail
GRANA="${1:-main}"
REPO="${REPO:-https://github.com/ductura/Ductura-plagijat-cisto.git}"
KOD=/opt/ductura/kod NODE=/opt/ductura/node PODACI=/var/lib/ductura/podaci
export PATH="$NODE/bin:$PATH" DEBIAN_FRONTEND=noninteractive

[ "$(id -u)" = 0 ] || { echo "Pokreni kao root: sudo bash $0" >&2; exit 1; }
case "$(uname -m)" in x86_64) ARH=x64 ;; aarch64) ARH=arm64 ;; *) echo "Nepodržan procesor: $(uname -m)" >&2; exit 1 ;; esac

echo "1/5 Sustavski paketi"
apt-get update -qq
apt-get install -y -qq git curl ca-certificates xz-utils python3 sqlite3 unattended-upgrades >/dev/null

echo "2/5 Node 24"
mkdir -p /opt/ductura
if ! "$NODE/bin/node" --version 2>/dev/null | grep -q '^v24\.'; then
  T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
  O=https://nodejs.org/dist/latest-v24.x
  curl -fsSL "$O/SHASUMS256.txt" -o "$T/zbroj"
  F="$(grep -o "node-v24[0-9.]*-linux-$ARH\.tar\.xz" "$T/zbroj" | head -1)"
  curl -fsSL "$O/$F" -o "$T/$F"
  (cd "$T" && grep " $F\$" zbroj | sha256sum -c --quiet)
  mkdir -p "$NODE" && tar -xJf "$T/$F" -C "$NODE" --strip-components=1
fi

echo "3/5 Kod ($GRANA)"
id ductura >/dev/null 2>&1 || useradd --system --home-dir /var/lib/ductura --shell /usr/sbin/nologin ductura
[ -d "$KOD/.git" ] || git clone -q --no-checkout "$REPO" "$KOD"
git -C "$KOD" fetch -q origin "$GRANA"
git -C "$KOD" checkout -q --detach FETCH_HEAD
[ -f "$KOD/alati/skupi-web.ts" ] || { echo "Grana $GRANA nema skupljača." >&2; exit 1; }
(cd "$KOD" && npm ci --omit=dev --omit=optional --ignore-scripts --no-audit --no-fund --silent)
install -d -o ductura -g ductura -m 750 /var/lib/ductura "$PODACI"

echo "4/5 Servisi"
ZASTITA="User=ductura
WorkingDirectory=/var/lib/ductura
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=/var/lib/ductura
Nice=10"
cat > /etc/systemd/system/ductura-wikipedija.service <<U
[Unit]
Description=Ductura: jednokratni uvoz hrvatske Wikipedije
Wants=network-online.target
After=network-online.target
ConditionPathExists=!$PODACI/wikipedija.gotova

[Service]
Type=oneshot
$ZASTITA
TimeoutStartSec=infinity
ExecStart=$NODE/bin/node $KOD/alati/uvezi-wikipediju.ts
ExecStartPost=/bin/sh -c 'touch $PODACI/wikipedija.gotova; rm -f $PODACI/hrwiki_content-*.json.bz2'
U
# Skupljac ceka kraj uvoza, jer dva velika upisa u istu bazu smetaju jedan drugome.
cat > /etc/systemd/system/ductura-skupljac.service <<U
[Unit]
Description=Ductura: skupljanje hrvatskih web-stranica
Wants=network-online.target ductura-wikipedija.service
After=network-online.target ductura-wikipedija.service
StartLimitIntervalSec=0

[Service]
$ZASTITA
ExecStart=$NODE/bin/node $KOD/alati/skupi-web.ts --minuta 1440 --ponovi-kvar --slobodno-gb 5
Restart=always
RestartSec=60
RestartPreventExitStatus=3

[Install]
WantedBy=multi-user.target
U
cat > /usr/local/bin/ductura <<'U'
#!/usr/bin/env bash
# Upravljanje skupljacem na posluzitelju.
set -euo pipefail
P=/var/lib/ductura/podaci S=ductura-skupljac
kao() { runuser -u ductura -- "$@"; }
broj() { [ -f "$P/$1" ] && kao sqlite3 -readonly -cmd ".timeout 10000" "$P/$1" "$2" 2>/dev/null || echo "još nema"; }
[ "$(id -u)" = 0 ] || { echo "Pokreni kao root: sudo ductura $*" >&2; exit 1; }
case "${1:-stanje}" in
  stanje)
    echo "Skupljač:            $(systemctl is-active $S || true)"
    echo "Uvoz Wikipedije:     $([ -f $P/wikipedija.gotova ] && echo gotov || systemctl is-active ductura-wikipedija || true)"
    echo "Stranica u bazi:     $(broj pamcenje.sqlite 'SELECT count(*) FROM stranica')"
    echo "Skupljeno s weba:    $(broj skupljac.sqlite 'SELECT coalesce(sum(spremljeno),0) FROM host')"
    echo "Hrvatskih hostova:   $(broj skupljac.sqlite 'SELECT count(*) FROM host')"
    echo "  odbilo:            $(broj skupljac.sqlite "SELECT count(*) FROM host WHERE stanje='odbio'")"
    echo "  ne javlja se:      $(broj skupljac.sqlite "SELECT count(*) FROM host WHERE stanje='kvar'")"
    echo "Veličina podataka:   $(du -sh $P | cut -f1)"
    echo "Slobodno na disku:   $(df -h --output=avail $P | tail -1 | tr -d ' ')" ;;
  zapis) journalctl -u $S -u ductura-wikipedija -n "${2:-40}" --no-pager ;;
  stani) systemctl disable --now $S; echo "Zaustavljeno. Nastavi: ductura kreni" ;;
  kreni) systemctl enable $S; systemctl start --no-block $S; echo "Pokrenuto." ;;
  kopija)
    K=$P/kopija; kao mkdir -p "$K"
    V=$(( $(stat -c %s $P/pamcenje.sqlite) / 1000000 )); L=$(( $(df --output=avail -B1000000 $P | tail -1) ))
    [ $L -gt $((V + 5000)) ] || { echo "Nema mjesta za kopiju: treba $((V + 5000)) MB, slobodno je $L MB." >&2; exit 1; }
    kao rm -f "$K/novo.sqlite"
    kao sqlite3 -cmd ".timeout 60000" $P/pamcenje.sqlite "VACUUM INTO '$K/novo.sqlite'"
    [ "$(kao sqlite3 "$K/novo.sqlite" 'PRAGMA quick_check')" = ok ] || { echo "Kopija nije ispravna." >&2; exit 1; }
    kao mv "$K/novo.sqlite" "$K/pamcenje.sqlite"; ls -lh "$K/pamcenje.sqlite" ;;
  nadogradi) bash /opt/ductura/kod/alati/posluzitelj.sh "${2:-main}" ;;
  *) echo "Naredbe: ductura stanje | zapis [redaka] | stani | kreni | kopija | nadogradi [grana]" >&2; exit 2 ;;
esac
U
chmod 755 /usr/local/bin/ductura
systemctl daemon-reload

echo "5/5 Pokretanje"
systemctl enable -q ductura-skupljac.service
# Ne ceka se uvoz Wikipedije (oko pola sata); skupljac krece sam nakon njega.
systemctl stop ductura-skupljac.service
systemctl start --no-block ductura-skupljac.service
echo "Gotovo. Stanje: ductura stanje"
