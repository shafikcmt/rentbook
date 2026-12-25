import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DISTRICTS, isInBangladesh, KNOWN_PLACES, locationProblem } from '../src/index';

test('every place we know is inside Bangladesh', () => {
  for (const p of [...DISTRICTS, ...KNOWN_PLACES]) assert.ok(isInBangladesh(p), p.slug);
});

test('a VPN or network guess is not trusted', () => {
  assert.equal(locationProblem({ lat: -1.2806, lng: 36.8262 }, 20), 'outside'); // Nairobi
  assert.equal(locationProblem({ lat: 0, lng: 0 }), 'outside');
  assert.equal(locationProblem({ lat: 23.81, lng: 90.41 }, 48_000), 'coarse');
  assert.equal(locationProblem({ lat: 23.81, lng: 90.41 }, 30), null);
  assert.equal(locationProblem({ lat: 23.81, lng: 90.41 }, null), null);
});
