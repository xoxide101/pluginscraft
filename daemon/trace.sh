#!/bin/sh
# craft-trace: traces the routes PluginsCraft asks for (data/trace-targets.txt, one address per line, written by the routes task)
# every 5 minutes, all at once, into data/trace/<address>.txt. It runs as root in its own small container: tracing needs raw sockets.
D=/app/data
mkdir -p "$D/trace"
while true; do
  if [ -f "$D/trace-targets.txt" ]; then
    for ip in $(grep -Eo '^[0-9a-fA-F.:]+' "$D/trace-targets.txt"); do
      ( traceroute -n -m 20 -w 2 -q 2 "$ip" > "$D/trace/$ip.tmp" 2>&1; mv "$D/trace/$ip.tmp" "$D/trace/$ip.txt"; chmod 644 "$D/trace/$ip.txt" ) &
    done
    wait
    date +%s > "$D/trace/.beat"
  fi
  sleep 300
done
