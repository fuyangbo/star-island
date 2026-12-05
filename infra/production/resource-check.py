#!/usr/bin/python3
import os,sys
m={line.split(':')[0]:int(line.split()[1]) for line in open('/proc/meminfo')}
free=m['MemAvailable']//1024
minimum=int(sys.argv[1]) if len(sys.argv)>1 else 650
if free<minimum:
 print(f'math-growth blocked: available memory {free} MiB below {minimum} MiB',file=sys.stderr);sys.exit(1)
print(f'math-growth resource gate passed: {free} MiB available')
