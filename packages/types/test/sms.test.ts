import assert from 'node:assert/strict';
import { test } from 'node:test';
import { smsCost, smsDue, smsParts } from '../src/index.ts';

test('English SMS: 160 chars in one part, 153 per part after that', () => {
  assert.equal(smsParts('RentBook code: 1234. Do not share it with anyone.'), 1);
  assert.equal(smsParts('a'.repeat(160)), 1);
  assert.equal(smsParts('a'.repeat(161)), 2);
  assert.equal(smsParts('a'.repeat(306)), 2);
  assert.equal(smsParts('a'.repeat(307)), 3);
});

test('GSM extended characters count twice', () => {
  assert.equal(smsParts('{'.repeat(80)), 1);
  assert.equal(smsParts('{'.repeat(81)), 2);
});

test('Bangla / Unicode SMS: 70 chars in one part, 67 per part after that', () => {
  assert.equal(smsParts('আপনার কোড ১২৩৪'), 1);
  assert.equal(smsParts('ক'.repeat(70)), 1);
  assert.equal(smsParts('ক'.repeat(71)), 2);
  assert.equal(smsParts('a'.repeat(100) + '→'), 2);
});

test('cost is parts × rate, only for sent SMS', () => {
  assert.equal(smsCost(2, 35, 'SENT'), 70);
  assert.equal(smsCost(2, 35, 'FAILED'), 0);
  assert.equal(smsCost(1, 35, 'TEST'), 0);
});

test('due is spent minus recharged', () => {
  assert.equal(smsDue(10_500, 10_000), 500);
  assert.equal(smsDue(0, 2_000), -2_000);
});
