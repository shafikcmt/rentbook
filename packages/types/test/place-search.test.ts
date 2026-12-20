import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  completionFor,
  describePoint,
  foldSpelling,
  searchKnownPlaces,
  suggestPlaces,
} from '../src/index.ts';

const top = (q: string) => searchKnownPlaces(q, 3)[0]?.place.nameBn;

test('one Bangla letter is enough', () => {
  assert.equal(top('ঢ'), 'ঢাকা');
  assert.equal(top('ট'), 'টাঙ্গাইল');
});

test('English, Banglish and old names all match', () => {
  assert.equal(top('dha'), 'ঢাকা');
  assert.equal(top('chittagong'), 'চট্টগ্রাম');
  assert.equal(top('comilla'), 'কুমিল্লা');
  assert.equal(top('mirpur 10'), 'মিরপুর ১০');
  assert.equal(top('মিরপুর 10'), 'মিরপুর ১০');
});

test('common spelling mistakes are forgiven', () => {
  assert.equal(foldSpelling('টাংগাইল'), foldSpelling('টাঙ্গাইল'));
  assert.equal(top('টাংগাইল'), 'টাঙ্গাইল');
  assert.equal(top('গুলসান'), 'গুলশান ১');
  assert.equal(top('tangile'), 'টাঙ্গাইল');
  const typo = searchKnownPlaces('sylet')[0];
  assert.equal(typo?.place.nameBn, 'সিলেট');
  assert.equal(typo?.fuzzy, true);
});

test('typo guesses are hidden once something clearly matches', () => {
  assert.ok(searchKnownPlaces('মিরপুর ১০').every((m) => !m.fuzzy));
});

test('typed house and road details are kept', () => {
  const [first] = suggestPlaces('বাসা ১২, রোড ৫, মিরপুর ১০');
  assert.equal(first?.label, 'বাসা ১২, রোড ৫, মিরপুর ১০');
  assert.match(first?.secondary ?? '', /মিরপুর ১০/);
});

test('greyed completion only when the suggestion starts with the text', () => {
  assert.equal(completionFor('ঢ', 'ঢাকা'), 'াকা');
  assert.equal(completionFor('dh', 'Dhaka'), 'aka');
  assert.equal(completionFor('x', 'ঢাকা'), '');
});

test('a GPS point gets the nearest area name', () => {
  assert.equal(describePoint({ lat: 23.807, lng: 90.37 }).label, 'মিরপুর ১০, ঢাকা');
  assert.equal(describePoint({ lat: 24.25, lng: 89.92 }).label, 'টাঙ্গাইল');
});
