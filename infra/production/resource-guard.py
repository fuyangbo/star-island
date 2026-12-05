#!/usr/bin/python3
"""Protect the host, with bounded recovery only after a guard-initiated stop."""
import json
import os
import subprocess
import time
from pathlib import Path

STATE = Path('/var/lib/math-growth/guard-state.json')
INHIBIT = Path('/var/lib/math-growth/maintenance')
CONTAINERS = ['math-growth-api-1', 'math-growth-postgres-1', 'math-growth-redis-1']


def evaluate(available, pressure, active, enabled, state, now, inhibited=False, activating=False):
    state = dict(state)
    attempts = [t for t in state.get('attempts', []) if now - t < 86400]
    state['attempts'] = attempts
    # PSI includes stalls inside memory-capped containers. It alone does not
    # establish that the host is running out of memory.
    dangerous = available < 256 or (available < 384 and pressure >= 2.0)
    if dangerous:
        state.pop('healthy_since', None)
        if active:
            state['guard_stopped'] = True
            state['last_stop'] = now
            return 'stop', state
        return None, state
    if activating:
        return None, state
    if active:
        state['guard_stopped'] = False
        state.pop('healthy_since', None)
        return None, state
    if not state.get('guard_stopped') or not enabled or inhibited:
        state.pop('healthy_since', None)
        return None, state
    if available < 576 or pressure >= 0.5:
        state.pop('healthy_since', None)
        return None, state
    state.setdefault('healthy_since', now)
    if now - state['healthy_since'] < 120 or now - state.get('last_stop', now) < 300:
        return None, state
    if len(attempts) >= 3 or now - state.get('last_attempt', 0) < 600:
        return None, state
    state['last_attempt'] = now
    state['attempts'] = attempts + [now]
    state.pop('healthy_since', None)
    return 'start', state


def command(args, timeout=5):
    try:
        return subprocess.run(args, timeout=timeout, check=False,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0
    except (subprocess.TimeoutExpired, OSError):
        return False


def main():
    memory = {line.split(':')[0]: int(line.split()[1]) for line in Path('/proc/meminfo').read_text().splitlines()}
    available = memory['MemAvailable'] // 1024
    pressure = 0.0
    try:
        for line in Path('/proc/pressure/memory').read_text().splitlines():
            if line.startswith('full '):
                pressure = float(dict(p.split('=') for p in line.split()[1:])['avg10'])
    except (OSError, KeyError, ValueError):
        pass
    try:
        state = json.loads(STATE.read_text())
    except (OSError, ValueError):
        state = {}
    # Protect startup too, but preserve the recovery marker during transitions.
    try:
        status = subprocess.run(['systemctl', 'show', '-p', 'ActiveState', '--value', 'math-growth.service'],
                                capture_output=True, text=True, timeout=5).stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return
    if status == 'deactivating':
        return
    active = status in ('active', 'activating')
    enabled = command(['systemctl', 'is-enabled', '--quiet', 'math-growth.service'])
    action, state = evaluate(available, pressure, active, enabled, state, time.time(), INHIBIT.exists(), status == 'activating')
    STATE.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temp = STATE.with_suffix('.next')
    temp.write_text(json.dumps(state))
    temp.chmod(0o600)
    os.replace(temp, STATE)
    if action == 'stop':
        print(f'Stopping math-growth: available={available}MiB full_pressure={pressure}', flush=True)
        command(['systemctl', '--no-block', 'stop', 'math-growth.service'])
        command(['docker', 'stop', '--timeout', '5', *CONTAINERS], timeout=25)
    elif action == 'start':
        print(f'Recovering math-growth: available={available}MiB full_pressure={pressure}; attempt={len(state["attempts"])}/3 in 24h', flush=True)
        command(['systemctl', '--no-block', 'start', 'math-growth.service'])


if __name__ == '__main__':
    main()
