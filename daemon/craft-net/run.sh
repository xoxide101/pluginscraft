#!/bin/sh
# craft-net's start: one supervisor, one program per network part. CRAFT_NET_OFF="dhcp,lldp" leaves parts out
# (e.g. a test beside a running copy). The ports are settings too: CRAFT_PROBE_PORT (7077), CRAFT_SYSLOG_PORT (514),
# CRAFT_TRAPS_PORT (162), CRAFT_DHCP_PORT (67), CRAFT_INVENTORY_PORT (7080); the flow port is a NetCraft setting (2055).
# The image runs the copy of this file in the PluginsCraft folder when there is one (so a new part needs no rebuild).
OFF=",${CRAFT_NET_OFF:-},"
C=/tmp/supervisord.conf
cat > "$C" <<CONF
[supervisord]
nodaemon=true
logfile=/dev/null
logfile_maxbytes=0
pidfile=/tmp/supervisord.pid
user=root
CONF
add() {   # name, command
  case "$OFF" in *",$1,"*) echo "craft-net: $1 is off"; return;; esac
  cat >> "$C" <<CONF

[program:$1]
command=$2
directory=/app
autorestart=true
startsecs=3
startretries=1000000
stopasgroup=true
killasgroup=true
stdout_logfile=/dev/stdout
stdout_logfile_maxbytes=0
redirect_stderr=true
CONF
}
add probe  "sh daemon/trace.sh"         # the probe (ping, trace, DNS, SNMP, TCP/HTTP/TLS, Wake-on-LAN, nmap) and the ping / trace / scan loops
add lldp   "sh daemon/lldp.sh"          # this server's LLDP: announces it and hears its neighbours
add traps  "php daemon/traps.php"       # SNMP traps
add dhcp   "php daemon/dhcp.php"        # listens to DHCP requests (answers none)
add syslog "php daemon/syslog.php"      # syslog, UDP + TCP
add flows  "php daemon/flows.php"       # flows (NetFlow v5/v9, IPFIX): off until turned on in NetCraft (Monitor › Flows), then UDP 2055
add agents "node daemon/agents.mjs"     # inventory agents (GLPI Agent / FusionInventory) push here (CRAFT_INVENTORY_PORT, 7080)
add knocks "php daemon/knocks.php"      # knocks: every outside connection to the web ports (80, 443), scanners too
echo "craft-net: starting $(grep -c '^\[program:' "$C") parts"
exec supervisord -c "$C"
