# Both sides keep sending after the move. How long until each one gives up? (About 16 minutes.)
. ./net.sh; net_up; mkdir -p raw
in_ns server python3 giveup.py server > raw/long-server.txt & S=$!; sleep .4
in_ns phone python3 giveup.py phone > raw/long-phone.txt & P=$!; sleep 3; move; echo "moved at ~3s" > raw/long-note.txt
wait $S $P; echo done >> raw/long-note.txt; net_down
cat raw/long-*.txt
