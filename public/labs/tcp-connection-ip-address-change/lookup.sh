# Sunshine and Postel's plan, March 1980: the plane reports where it is to a directory, and the base looks it up.
# lookup.sh crosses once, --zigzag crosses every second, --enemy lets the enemy try. The lookup takes 1.5 seconds end to end (my number, not theirs).
. ./net.sh; net_up; mkdir -p raw; F=raw/lookup${1:-}.txt; : > $F; own_address
LAG=1.5
flight lookup "$1"
