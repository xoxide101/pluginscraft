#!/bin/sh
# craft-lldp: this server's own LLDP, for NetCraft's 🔗 Layer 2 (PluginsCraft l2.map reads data/lldp-self.json).
# lldpd says who this server is on its network port (so switches and other LLDP devices see it) and hears every device
# that says the same: LLDP, and Cisco CDP, Foundry FDP, Extreme EDP, Nortel SONMP. Every minute the neighbours are written
# as lldpcli's json0. QNAP's own system has no LLDP; this is the way to have it.
# Its own container because lldpd needs NET_ADMIN (it sets a packet priority on its socket); nothing else runs here.
# Interfaces: the real ones (eth*, en*); a virtual card (virtio, as on a QNAP running as a VM) is named so lldpd takes it.
# New code copied in: it starts itself again.
D=/app/data
ME="$0"; SUM=$(md5sum "$ME" | cut -c1-32)
command -v lldpd > /dev/null 2>&1 || apk add --no-cache lldpd > "$D/lldp.log" 2>&1
IFS_LIST=$(ls /sys/class/net | grep -E '^(eth|en|eno|ens|enp)[0-9a-z]*$' | tr '\n' ',' | sed 's/,$//')
pkill lldpd 2>/dev/null; sleep 1; mkdir -p /var/run/lldpd
lldpd -c -f -e -s ${IFS_LIST:+-I "$IFS_LIST"} >> "$D/lldp.log" 2>&1
echo "$(date -u +%FT%TZ) lldpd started on: ${IFS_LIST:-every physical port}" >> "$D/lldp.log"
while true; do
  if timeout -s KILL 10 lldpcli -f json0 show neighbors details > "$D/lldp-self.tmp" 2>> "$D/lldp.log"; then mv "$D/lldp-self.tmp" "$D/lldp-self.json"; chmod 644 "$D/lldp-self.json"; fi
  lldpcli show chassis > /dev/null 2>&1 || { echo "$(date -u +%FT%TZ) lldpd stopped: starting again" >> "$D/lldp.log"; exec sh "$ME"; }
  [ "$(wc -c < "$D/lldp.log")" -gt 200000 ] && : > "$D/lldp.log"
  i=0; while [ $i -lt 12 ]; do sleep 5; i=$((i + 1)); [ "$(md5sum "$ME" | cut -c1-32)" != "$SUM" ] && exec sh "$ME"; done
done
