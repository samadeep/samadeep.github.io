# The phone's next segment, made by hand and sent five ways: same ports, same sequence numbers.
. ./net.sh; net_up; mkdir -p raw; ip netns exec server cat /sys/class/net/eth0/address > raw/server-mac
in_ns server tcpdump -l --immediate-mode -n -S -vv -i eth0 tcp > raw/delete-dump.txt 2>/dev/null & D=$!; sleep .7
in_ns server python3 hold.py server > raw/delete-app.txt & S=$!; sleep .4
in_ns phone python3 hold.py phone & P=$!; sleep .7
read SPORT SEQ ACK TV TE < <(python3 - <<'P'
import re
t=open("raw/delete-dump.txt").read(); m=re.findall(r"10\.0\.1\.2\.(\d+) > 10\.0\.9\.9\.7000: Flags \[P\.\].*?seq \d+:(\d+), ack (\d+).*?TS val (\d+) ecr (\d+)",t)[-1]
print(m[0],m[1],m[2],int(m[3])+5,m[4])
P
)
move
probe() { echo "== $1"; shift
  local before=$(in_ns server nstat -az | awk '/TcpInCsumErrors|TcpOutRsts|TcpExtTCPChallengeACK /{print $1,$2}')
  local n=$(wc -l < raw/delete-dump.txt); in_ns router python3 inject.py "$@"; sleep .5
  tail -n +$((n+1)) raw/delete-dump.txt | grep -E "10\.0\." | sed -E 's/, options.*length/, length/; s/^ +//'
  echo "server counters: before [$(echo $before)] after [$(echo $(in_ns server nstat -az | awk '/TcpInCsumErrors|TcpOutRsts|TcpExtTCPChallengeACK /{print $1,$2}'))]"
  echo "server app: $(tail -1 raw/delete-app.txt)"; }
probe "new address, checksum still made for the old one"        10.0.2.2 10.0.1.2 $SPORT $SEQ $ACK $TV $TE "from the new network"
probe "new address, checksum made for the new one"              10.0.2.2 10.0.2.2 $SPORT $SEQ $ACK $TV $TE "from the new network"
probe "a stranger's address, checksum made for it"               10.0.3.3 10.0.3.3 $SPORT $SEQ $ACK $TV $TE "from a stranger"
in_ns router ethtool -K r-srv tx on >/dev/null   # let the "do not check" mark cross the cable
probe "new address, pseudo header deleted (receiver never checks)" 10.0.2.2 10.0.1.2 $SPORT $SEQ $ACK $TV $TE "from the new network" --unchecked
in_ns router ethtool -K r-srv tx off >/dev/null
probe "control: old address, same segment"                      10.0.1.2 10.0.1.2 $SPORT $SEQ $ACK $TV $TE "from the old network"
echo; in_ns server ss -tn; kill $P $S $D; wait 2>/dev/null; net_down
