#!/bin/bash
# sudo ./lab.sh ports [--today]|both|lookup [--zigzag|--enemy]|quic|mptcp|delete
# Everything runs inside throwaway network namespaces; your own network is not touched.
# Needs Linux, iproute2, ethtool, tcpdump, nftables, python3 (and `pip install aioquic` for quic).
cd "$(dirname "$0")" && mkdir -p raw && s="$1.sh" && shift && [ -f "$s" ] || { sed -n 2p "$0"; exit 1; }
exec unshare -m --propagation private bash -c 'mkdir -p /run/netns; mount -t tmpfs tmpfs /run/netns; exec bash "$@"' _ "$s" "$@"
