#!/bin/sh
# craft-trace: traces the routes PluginsCraft asks for (data/trace-targets.txt, one address per line, written by the routes task)
# every 5 minutes into data/trace/<address>.txt. It runs as root in its own small container: tracing needs raw sockets.
# ICMP probes (-I, like Windows tracert): many networks drop the UDP ones at their edge.
# One at a time: busybox traceroute copies running together use the same ports and mix up each other's answers.
# New code copied in: it starts itself again (no container restart needed).
D=/app/data
ME="$0"; SUM=$(md5sum "$ME" | cut -c1-32)
mkdir -p "$D/trace"
while true; do
  if [ -f "$D/trace-targets.txt" ]; then
    for ip in $(grep -Eo '^[0-9a-fA-F.:]+' "$D/trace-targets.txt"); do
      traceroute -I -n -m 18 -w 1 -q 1 "$ip" > "$D/trace/$ip.tmp" 2>&1
      mv "$D/trace/$ip.tmp" "$D/trace/$ip.txt"; chmod 644 "$D/trace/$ip.txt"
    done
    date +%s > "$D/trace/.beat"
  fi
  i=0
  while [ $i -lt 60 ]; do
    sleep 5; i=$((i + 1))
    [ "$(md5sum "$ME" | cut -c1-32)" != "$SUM" ] && exec sh "$ME"
  done
done
