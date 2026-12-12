#!/bin/sh
# craft-trace: traces the routes PluginsCraft asks for (data/trace-targets.txt, one address per line, written by the routes task)
# (all hourly, failed or new ones every 5 minutes) into data/trace/<address>.txt, and pings the probes (the same: hourly, failed ones every 5 minutes) (data/ping-targets.txt, written by the probes task: RIPE Atlas
# anchors, servers meant to be measured) into data/ping/<address>.txt. It runs as root in its own small container: tracing and ping need raw sockets.
# ICMP probes (-I, like Windows tracert): many networks drop the UDP ones at their edge.
# Traces one at a time: busybox traceroute copies running together use the same ports and mix up each other's answers.
# Pings 16 at a time (each ping has its own id, so they do not mix).
# 📡 Network scan: data/scan-targets.txt (written by the scan task: a running scan's addresses, else the kept and watched devices)
# into data/scan-ping/<address>.txt, 32 at a time (2 pings, 1 s wait: home network; not -q, so each reply's ttl= is kept: the system hint). A new list is pinged within 5 s.
# IPv6: data/scan-v6-targets.txt ("address [interface]" a line: ff02::1 = every IPv6 device on that segment, then each device's likely
# addresses; the ff02::1 ping also goes out from each of the server’s internet addresses, so devices answer from theirs) into data/scan-ping6/<address with : as _>.txt. Pinging fills the server's IPv6 neighbour list (MAC → address), which the
# scan reads: a device that drops the ping itself still answers the neighbour question first.
# NetCraft's probe (the agent): daemon/netcraft-probe.mjs, a copy of netcraft/probe/probe.mjs, on 127.0.0.1:7077 only (ping, trace, DNS,
# SNMP, Wake-on-LAN, TCP, nmap sweeps for NetCraft); server/probe.php passes calls through for the owner and admins. The first start
# installs Node, nmap, SNMP tools and iputils' ping (same output the scan already reads); started again if it stops or its file changes.
# Every ping and trace has a hard time limit (timeout -s KILL): busybox's ping once printed its result and never exited,
# and 16 of those stalled the whole loop for 2.5 days (2026-12-08).
# New code copied in: it starts itself again (no container restart needed).
D=/app/data
ME="$0"; SUM=$(md5sum "$ME" | cut -c1-32)
PP=7077; [ -n "$CRAFT_PROBE_PORT" ] && PP="$CRAFT_PROBE_PORT"   # the probe's port (craft-net can move it)
mkdir -p "$D/trace" "$D/ping" "$D/scan-ping" "$D/scan-ping6"
scan_ping() {
  if [ -f "$D/scan-targets.txt" ]; then
    date +%s > "$D/scan-ping/.start"
    grep -Eo '^[0-9.]+' "$D/scan-targets.txt" | xargs -P 32 -n 1 sh -c 'timeout -s KILL 8 ping -c 2 -W 1 "$1" > "/app/data/scan-ping/$1.tmp" 2>&1; mv "/app/data/scan-ping/$1.tmp" "/app/data/scan-ping/$1.txt"; chmod 644 "/app/data/scan-ping/$1.txt"' _
    touch "$D/scan-ping/.beat"
  fi
}
scan_v6() {
  if [ -f "$D/scan-v6-targets.txt" ]; then
    grep -E '^ff02::' "$D/scan-v6-targets.txt" | while read -r a ifc; do
      timeout -s KILL 8 ping -6 -c 2 -W 1 -I "$ifc" "$a" > /dev/null 2>&1
      # the same "everyone" ping from each of the server's internet (global) addresses on that wire: devices then answer
      # from THEIR internet address (privacy and random ones too, which can not be guessed), so it lands in the neighbour list
      for g in $(ip -6 addr show dev "$ifc" scope global 2>/dev/null | awk '/inet6/ && !/temporary|deprecated|tentative/ {sub(/\/.*/, "", $2); print $2}' | head -3); do
        timeout -s KILL 8 ping -6 -c 2 -W 2 -I "$g" "$a" > /dev/null 2>&1
      done
    done
    grep -Eiv '^ff02::' "$D/scan-v6-targets.txt" | grep -Ei '^[0-9a-f]*:[0-9a-f:]+( [A-Za-z0-9_.@-]+)?$' | tr ' ' '|' | xargs -P 32 -n 1 sh -c 'a="${1%%|*}"; i=""; case "$1" in *"|"*) i="${1#*|}";; esac; set -- "$a" "$i"; f="/app/data/scan-ping6/$(echo "$1" | tr : _)"; if [ -n "$2" ]; then timeout -s KILL 8 ping -6 -c 2 -W 1 -I "$2" "$1" > "$f.tmp" 2>&1; else timeout -s KILL 8 ping -6 -c 2 -W 1 "$1" > "$f.tmp" 2>&1; fi; mv "$f.tmp" "$f.txt"; chmod 644 "$f.txt"' _
    touch "$D/scan-ping6/.beat"
  fi
}
probe_up() {
  F=/app/daemon/netcraft-probe.mjs; [ -f "$F" ] || return 0
  if ! command -v node > /dev/null 2>&1; then apk add --no-cache nodejs nmap net-snmp-tools iputils >> "$D/netcraft-probe.log" 2>&1 || return 0; fi
  [ -d /usr/share/nmap/scripts ] || apk add --no-cache nmap-scripts nmap-nselibs >> "$D/netcraft-probe.log" 2>&1   # the NSE information scripts
  P=$(md5sum "$F" | cut -c1-32)
  if [ "$P" != "$(cat "$D/.probe-sum" 2>/dev/null)" ]; then pkill -f netcraft-probe.mjs 2>/dev/null; echo "$P" > "$D/.probe-sum"; sleep 1; fi
  if ! pgrep -f netcraft-probe.mjs > /dev/null 2>&1; then
    [ -f "$D/netcraft-probe.log" ] && [ "$(wc -c < "$D/netcraft-probe.log")" -gt 1000000 ] && : > "$D/netcraft-probe.log"
    export PORT="$PP"; nohup node "$F" >> "$D/netcraft-probe.log" 2>&1 &
  fi
}
[ -s "$D/.probe-local" ] || { head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$D/.probe-local"; chown 99 "$D/.probe-local"; chmod 600 "$D/.probe-local"; }   # the key the API shows the probe for POST calls
printf '{"probePort":%s,"inventoryPort":%s,"at":%s}\n' "$PP" "${CRAFT_INVENTORY_PORT:-7080}" "$(date +%s)" > "$D/craft-net.json"   # where the web side finds the probe
probe_up
while true; do
  NOW=$(date +%s)
  # the world probes: all of them hourly; between, only the ones that failed (or are new) every pass (5 minutes)
  if [ -f "$D/ping-targets.txt" ]; then
    if [ $((NOW - $(cat "$D/ping/.full" 2>/dev/null || echo 0))) -ge 3600 ]; then LIST=$(grep -Eo '^[0-9.]+' "$D/ping-targets.txt"); echo "$NOW" > "$D/ping/.full"
    else LIST=$(for ip in $(grep -Eo '^[0-9.]+' "$D/ping-targets.txt"); do f="$D/ping/$ip.txt"; if [ ! -f "$f" ] || grep -q ' 100% packet loss' "$f"; then echo "$ip"; fi; done); fi
    if [ -n "$LIST" ]; then
      echo "$LIST" | xargs -P 16 -n 1 sh -c 'timeout -s KILL 15 ping -c 3 -W 2 -q "$1" > "/app/data/ping/$1.tmp" 2>&1; mv "/app/data/ping/$1.tmp" "/app/data/ping/$1.txt"; chmod 644 "/app/data/ping/$1.txt"' _
      date +%s > "$D/ping/.beat"
    fi
  fi
  # the route traces: all hourly; between, only new ones (no trace yet) or ones that reached nothing
  if [ -f "$D/trace-targets.txt" ]; then
    FULL=0; [ $((NOW - $(cat "$D/trace/.full" 2>/dev/null || echo 0))) -ge 3600 ] && { FULL=1; echo "$NOW" > "$D/trace/.full"; }
    for ip in $(grep -Eo '^[0-9a-fA-F.:]+' "$D/trace-targets.txt"); do
      if [ "$FULL" = 0 ] && [ -s "$D/trace/$ip.txt" ] && grep -q "$ip" "$D/trace/$ip.txt" && tail -1 "$D/trace/$ip.txt" | grep -q ' ms'; then continue; fi
      timeout -s KILL 60 traceroute -I -n -m 18 -w 1 -q 1 "$ip" > "$D/trace/$ip.tmp" 2>&1
      mv "$D/trace/$ip.tmp" "$D/trace/$ip.txt"; chmod 644 "$D/trace/$ip.txt"
    done
    date +%s > "$D/trace/.beat"
  fi
  scan_ping
  scan_v6
  i=0
  while [ $i -lt 60 ]; do
    sleep 5; i=$((i + 1))
    [ "$D/scan-targets.txt" -nt "$D/scan-ping/.beat" ] && scan_ping
    [ "$D/scan-v6-targets.txt" -nt "$D/scan-ping6/.beat" ] && scan_v6
    probe_up
    [ "$(md5sum "$ME" | cut -c1-32)" != "$SUM" ] && exec sh "$ME"
  done
done
