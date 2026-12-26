# The connection ID as a toy. id.sh: the ID alone. id.sh --proof: the ID plus a signature.
. ./net.sh; net_up; mkdir -p raw; export T0=$(date +%s.%N); O="${1:-}"; F=raw/id${O#-}.txt; : > $F
for w in server phone stranger; do in_ns $w python3 idconn.py $w $O >> $F & [ $w = server ] && sleep .15; done
sleep 2.7; move; wait; net_down; sort -n $F
