# craft-net: every network tool NetCraft uses, in one container (Alpine). The code comes from the PluginsCraft folder
# mounted at /app (so a deploy updates it; each part starts itself again when its file changes); this image only holds
# the tools and a supervisor that keeps the parts running.
FROM alpine:3.20
RUN apk add --no-cache tini supervisor \
      nodejs nmap nmap-scripts nmap-nselibs net-snmp-tools iputils lldpd \
      openssh-client sshpass ipmitool py3-impacket \
      php83 php83-posix php83-sockets php83-openssl php83-curl php83-mbstring php83-pcntl php83-ctype \
 && ln -sf /usr/bin/php83 /usr/bin/php
COPY run.sh /craft-net/run.sh
WORKDIR /app
ENTRYPOINT ["/sbin/tini", "--", "sh", "-c", "if [ -f /app/daemon/craft-net/run.sh ]; then exec sh /app/daemon/craft-net/run.sh; else exec sh /craft-net/run.sh; fi"]
