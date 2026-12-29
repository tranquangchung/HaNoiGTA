#!/bin/bash
# exit when 1-min load average drops below threshold (arg1, default 15)
T=${1:-15}
while true; do
  L=$(cut -d' ' -f1 /proc/loadavg)
  OK=$(python3 -c "print(1 if $L < $T else 0)")
  if [ "$OK" = "1" ]; then echo "load $L < $T"; exit 0; fi
  sleep 20
done