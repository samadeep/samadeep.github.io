#!/usr/bin/env bash
# ./run.sh jvm | tests | jbmc | key     (key needs KEY_LIB, a folder with the KeY 3.0.0 jars)
set -euo pipefail
cd "$(dirname "$0")"; here=$PWD; out=$(mktemp -d)
timed() { local s; s=$(date +%s.%N); "$@"; printf '   %.2f s\n' "$(echo "$(date +%s.%N) - $s" | bc)"; }
case "${1:-}" in
  jvm)   javac -d "$out" jvm/Crash.java; java -Xmx3g -cp "$out" Crash 1000 1000000000 1073741824 1073741825 1500000000; python3 jvm/search.py ;;
  tests) javac -d "$out" jvm/Tests.java; for seed in ${SEEDS:-1}; do java -cp "$out" Tests "$seed" 1000000; done ;;
  jbmc)  javac --release 8 -g -d "$out" jbmc/Search.java 2>/dev/null; cd "$out"
         check() { local rc=0; jbmc Search --function "Search.$1" --unwind "$2" --unwinding-assertions --trace > log 2>&1 || rc=$?
           echo "$1: $(grep -oE 'VERIFICATION (SUCCESSFUL|FAILED)' log) $(grep -E '^  (low|high)=' log | cut -d' ' -f3 | sort -u | tr '\n' ' ' || true)"; }
         for f in fits one fixedAny shiftAny sameFits sameOne sameAny; do timed check "$f" 2; done; timed check upto8 10 ;;
  key)   : "${KEY_LIB:?set KEY_LIB to the folder with the KeY jars}"
         prove() { local rc=0; timeout 170 java -Xmx3g -Djava.awt.headless=true -cp "$KEY_LIB/*" de.uka.ilkd.key.core.Main --auto "$here/key/$1.key" > "$out/log" 2>&1 || rc=$?
           echo "$1: $(grep -oE 'Not proved|Proved|open: [0-9]+' "$out/log" | tr '\n' ' ')"; rm -f "$here"/key/*.proof; }
         for k in ${2:-before-school before-java after-java shift-java weak-java never-java}; do timed prove "$k"; done ;;
  *)     sed -n 2p "$0"; exit 1 ;;
esac
