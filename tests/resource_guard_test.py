import runpy
import unittest
from pathlib import Path

GUARD = Path(__file__).resolve().parents[1] / 'infra/production/resource-guard.py'
evaluate = runpy.run_path(str(GUARD))['evaluate']

class ResourceGuardTest(unittest.TestCase):
    def policy(self, memory=600, pressure=0, active=True, enabled=True, state=None, now=10000, inhibited=False):
        return evaluate(memory, pressure, active, enabled, state or {}, now, inhibited)

    def stopped(self):
        return {'guard_stopped': True, 'last_stop': 9000, 'healthy_since': 9700}

    def test_low_memory_always_stops(self):
        for pressure in [0, 1, 10]:
            action, state = self.policy(255, pressure)
            self.assertEqual(action, 'stop')
            self.assertTrue(state['guard_stopped'])

    def test_pressure_with_low_headroom_stops(self):
        self.assertEqual(self.policy(383, 2)[0], 'stop')
        self.assertEqual(self.policy(256, 2)[0], 'stop')

    def test_container_pressure_with_sufficient_host_memory_does_not_stop(self):
        for memory in [384, 500, 611]:
            self.assertIsNone(self.policy(memory, 15)[0])

    def test_healthy_host_does_not_stop(self):
        self.assertIsNone(self.policy(256, 1.99)[0])
        self.assertIsNone(self.policy(600, 0)[0])

    def test_manual_stop_is_not_restarted(self):
        self.assertIsNone(self.policy(active=False)[0])

    def test_recovery_requires_stable_memory_and_pressure(self):
        for memory, pressure in [(575, 0), (600, .5)]:
            action, state = self.policy(memory, pressure, False, state=self.stopped())
            self.assertIsNone(action)
            self.assertNotIn('healthy_since', state)

    def test_recovery_waits_two_minutes(self):
        state = {'guard_stopped': True, 'last_stop': 9000}
        action, state = self.policy(active=False, state=state)
        self.assertIsNone(action)
        self.assertIsNone(self.policy(active=False, state=state, now=10119)[0])
        self.assertEqual(self.policy(active=False, state=state, now=10120)[0], 'start')

    def test_recovery_waits_five_minutes_after_stop(self):
        state = self.stopped(); state['last_stop'] = 9800
        self.assertIsNone(self.policy(active=False, state=state)[0])

    def test_recovery_is_limited_to_three_attempts_per_day(self):
        state = self.stopped(); state['attempts'] = [8000, 8100, 8200]
        self.assertIsNone(self.policy(active=False, state=state)[0])
        state['attempts'] = [-90000, -89000, -88000]
        action, state = self.policy(active=False, state=state)
        self.assertEqual(action, 'start')
        self.assertEqual(len(state['attempts']), 1)

    def test_retry_backoff_is_ten_minutes(self):
        state = self.stopped(); state['last_attempt'] = 9500
        self.assertIsNone(self.policy(active=False, state=state)[0])

    def test_maintenance_or_disabled_unit_blocks_recovery(self):
        self.assertIsNone(self.policy(active=False, state=self.stopped(), inhibited=True)[0])
        self.assertIsNone(self.policy(active=False, state=self.stopped(), enabled=False)[0])

    def test_startup_preserves_recovery_marker_until_active(self):
        action, state = evaluate(600, 0, True, True, self.stopped(), 10000, activating=True)
        self.assertIsNone(action)
        self.assertTrue(state['guard_stopped'])
        self.assertEqual(evaluate(255, 0, True, True, state, 10001, activating=True)[0], 'stop')

    def test_successful_recovery_clears_stop_marker(self):
        _, state = self.policy(active=True, state=self.stopped())
        self.assertFalse(state['guard_stopped'])

if __name__ == '__main__':
    unittest.main()
