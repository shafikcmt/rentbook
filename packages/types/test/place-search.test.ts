import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  completionFor,
  bidOutcome,
  describePoint,
  driverProgress,
  travelTimeText,
  districtAt,
  editKeepsPin,
  foldSpelling,
  isAnsweredOffline,
  KNOWN_PLACES,
  movePin,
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

test('all upazilas are searchable and say which district they are in', () => {
  assert.ok(KNOWN_PLACES.filter((p) => p.isUpazila).length > 480);
  assert.equal(suggestPlaces('ধামরাই')[0]?.label, 'ধামরাই, ঢাকা');
  assert.equal(suggestPlaces('kaliakair', 'en')[0]?.label, 'Kaliakair, Gazipur');
  assert.equal(new Set(KNOWN_PLACES.map((p) => p.id)).size, KNOWN_PLACES.length);
});

test('busy areas come before an upazila with the same name', () => {
  assert.match(top('মিরপুর') ?? '', /^মিরপুর ১/);
  assert.equal(top('gabtoli'), 'গাবতলী বাস টার্মিনাল');
});

test('a GPS point is tagged with the right district', () => {
  assert.equal(districtAt({ lat: 23.8759, lng: 90.3795 }).slug, 'dhaka'); // Uttara
  assert.equal(districtAt({ lat: 23.937, lng: 90.141 }).slug, 'dhaka'); // Dhamrai
  assert.equal(districtAt({ lat: 23.9999, lng: 90.4203 }).slug, 'gazipur');
  assert.equal(describePoint({ lat: 23.95, lng: 90.13 }).label, 'ধামরাই, ঢাকা');
});

test('the paid address API is only needed when our list has no clear answer', () => {
  assert.equal(isAnsweredOffline('মিরপুর ১০'), true);
  assert.equal(isAnsweredOffline('ধামরাই'), true);
  assert.equal(isAnsweredOffline('রোড ৫, মিরপুর ১০'), false);
  assert.equal(isAnsweredOffline('কাশিমপুর'), false);
});

test('editing the address keeps the pin only when details are added', () => {
  assert.equal(editKeepsPin('মিরপুর ১০', 'বাসা ৫, মিরপুর ১০'), true);
  assert.equal(editKeepsPin('ঢাকা', 'সাভার'), false);
  assert.equal(editKeepsPin('মিরপুর ১', 'মিরপুর ১০'), false);
});

test('a dragged pin keeps the address nearby and renames it far away', () => {
  const from = { address: 'বাসা ৫, মিরপুর ১০', lat: 23.8069, lng: 90.3687 };
  assert.equal(movePin(from, { lat: 23.81, lng: 90.37 }).address, from.address);
  assert.equal(movePin(from, { lat: 23.937, lng: 90.141 }).address, 'ধামরাই, ঢাকা');
});

test('driver progress points at the pickup first and the destination once started', () => {
  const trip = { pickupLat: 23.8, pickupLng: 90.4, dropLat: 22.33, dropLng: 91.83 };
  const here = { lat: 23.75, lng: 90.4 };
  const before = driverProgress({ ...trip, status: 'ACCEPTED', driverLocation: here })!;
  assert.equal(before.to, 'pickup');
  assert.ok(before.km > 7 && before.km < 8);
  const after = driverProgress({ ...trip, status: 'IN_PROGRESS', driverLocation: here })!;
  assert.equal(after.to, 'drop');
  assert.ok(after.minutes > 300 && after.minutes < 600);
  assert.equal(driverProgress({ ...trip, status: 'ACCEPTED', driverLocation: null }), null);
  assert.equal(driverProgress({ ...trip, status: 'COMPLETED', driverLocation: here }), null);
});

test('travel time reads naturally', () => {
  const words = { hours: 'ঘণ্টা', minutes: 'মিনিট' };
  assert.equal(travelTimeText(35, words, String), '35 মিনিট');
  assert.equal(travelTimeText(121, words, String), '2 ঘণ্টা');
  assert.equal(travelTimeText(133, words, String), '2 ঘণ্টা 10 মিনিট');
});

test('a bid says what happened to it', () => {
  assert.equal(bidOutcome('PENDING', 'BIDDING'), 'WAITING');
  assert.equal(bidOutcome('ACCEPTED', 'IN_PROGRESS'), 'WON');
  assert.equal(bidOutcome('REJECTED', 'ACCEPTED'), 'LOST');
  assert.equal(bidOutcome('PENDING', 'ACCEPTED'), 'LOST');
  assert.equal(bidOutcome('PENDING', 'CANCELLED'), 'TRIP_CANCELLED');
});
