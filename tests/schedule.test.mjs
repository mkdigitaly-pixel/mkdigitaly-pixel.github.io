import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocateReleaseSlots } from '../lib/schedule.mjs';
test('the additional experiment uses 22:00 Moscow without moving the four core releases', () => {
 const core=['12:00','15:00','18:00','21:00'].map(time=>({publishedAt:'2026-12-24T'+time+':00+05:00'}));
 const original=structuredClone(core);
 const trial=allocateReleaseSlots(core,{now:'2026-12-23T12:00:00+05:00',releaseKind:'experimental',count:1});
 assert.deepEqual(trial,['2026-12-24T00:00:00+05:00']);
 assert.equal(new Date(trial[0]).toISOString(),'2026-12-23T19:00:00.000Z');
 assert.deepEqual(core,original);
 const reserved=trial.map(publishedAt=>({publishedAt}));
 assert.deepEqual(allocateReleaseSlots(reserved,{now:'2026-12-24T10:00:00+05:00',releaseKind:'visual-search',count:2}),['2026-12-24T12:00:00+05:00','2026-12-24T18:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots(reserved,{now:'2026-12-24T10:00:00+05:00',releaseKind:'differences',count:2}),['2026-12-24T15:00:00+05:00','2026-12-24T21:00:00+05:00']);
});
test('experiments protect midnight lead time and reservations on the previous calendar day', () => {
 assert.deepEqual(allocateReleaseSlots([],{now:'2026-12-23T23:01:00+05:00',releaseKind:'experimental',count:1}),['2026-12-25T00:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots([{publishedAt:'2026-12-23T22:30:00+05:00'}],{now:'2026-12-23T10:00:00+05:00',releaseKind:'experimental',count:1}),['2026-12-25T00:00:00+05:00']);
});
test('one additional slot never permits a sixth publication or a duplicate experiment', () => {
 const full=['00:00','12:00','15:00','18:00','21:00'].map(time=>({publishedAt:'2026-12-24T'+time+':00+05:00'}));
 assert.deepEqual(allocateReleaseSlots(full,{now:'2026-12-23T10:00:00+05:00',releaseKind:'experimental',count:1}),['2026-12-25T00:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots(full,{now:'2026-12-23T10:00:00+05:00',releaseKind:'all',count:1}),['2026-12-23T12:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots(full,{now:'2026-12-24T10:00:00+05:00',releaseKind:'all',count:1}),['2026-12-25T12:00:00+05:00']);
});
test('an existing 18:00 release counts toward three per day and new releases remain three hours apart', () => {
 const existing=[{publishedAt:'2026-10-23T18:00:00+05:00'}];
 assert.deepEqual(allocateReleaseSlots(existing,{now:'2026-10-22T14:00:00+05:00'}),[
 '2026-10-23T12:00:00+05:00','2026-10-23T15:00:00+05:00','2026-10-24T12:00:00+05:00']);
});
test('late preparation skips dates less than an hour ahead and protects off-grid existing releases', () => {
 assert.deepEqual(allocateReleaseSlots([],{now:'2026-10-23T14:30:00+05:00',count:1}),['2026-10-23T18:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots([{publishedAt:'2026-10-23T14:00:00+05:00'}],{now:'2026-10-22T14:00:00+05:00',count:1}),['2026-10-23T18:00:00+05:00']);
});
test('the Moscow windows preserve the reserved morning slot and allow three releases on free days', () => {
 const now = '2026-11-11T10:00:00+05:00';
 const existing = [{publishedAt:'2026-11-11T12:00:00+05:00'}];
 assert.deepEqual(allocateReleaseSlots(existing,{now}),[
 '2026-11-11T15:00:00+05:00','2026-11-11T18:00:00+05:00','2026-11-12T15:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots([],{now}),[
 '2026-11-11T15:00:00+05:00','2026-11-11T18:00:00+05:00','2026-11-11T21:00:00+05:00']);
});
test('the fourth morning release starts December 11 and preserves the three existing slots', () => {
 const existing=['15:00','18:00','21:00'].map(time=>({publishedAt:'2026-12-11T'+time+':00+05:00'}));
 assert.deepEqual(allocateReleaseSlots(existing,{now:'2026-12-10T10:00:00+05:00',releaseKind:'hidden-room',count:1}),['2026-12-11T12:00:00+05:00']);
 assert.deepEqual(existing.map(a=>a.publishedAt),['2026-12-11T15:00:00+05:00','2026-12-11T18:00:00+05:00','2026-12-11T21:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots([],{now:'2026-12-11T10:00:00+05:00',releaseKind:'all',count:4}),['2026-12-11T12:00:00+05:00','2026-12-11T15:00:00+05:00','2026-12-11T18:00:00+05:00','2026-12-11T21:00:00+05:00']);
});
test('hidden-room slots respect the one-hour lead time, occupied slots and old three-release limit', () => {
 const existing=['12:00','15:00','18:00','21:00'].map(time=>({publishedAt:'2026-12-11T'+time+':00+05:00'}));
 assert.deepEqual(allocateReleaseSlots(existing,{now:'2026-12-11T10:00:00+05:00',releaseKind:'hidden-room',count:1}),['2026-12-12T12:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots([],{now:'2026-12-11T11:01:00+05:00',releaseKind:'hidden-room',count:1}),['2026-12-12T12:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots([],{now:'2026-12-10T10:00:00+05:00',releaseKind:'all',count:4}),['2026-12-10T15:00:00+05:00','2026-12-10T18:00:00+05:00','2026-12-10T21:00:00+05:00','2026-12-11T12:00:00+05:00']);
});
test('regular articles leave the new daily search slot free', () => {
 assert.deepEqual(allocateReleaseSlots([],{now:'2026-12-11T10:00:00+05:00',count:3}),['2026-12-11T15:00:00+05:00','2026-12-11T18:00:00+05:00','2026-12-11T21:00:00+05:00']);
});

test('December 18 visual policy gives two search slots and two difference slots', () => {
 const now='2026-12-18T10:00:00+05:00';
 const searches=allocateReleaseSlots([],{now,count:2,releaseKind:'visual-search'});
 assert.deepEqual(searches,['2026-12-18T12:00:00+05:00','2026-12-18T18:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots(searches.map(publishedAt=>({publishedAt})),{now,count:2,releaseKind:'differences'}),['2026-12-18T15:00:00+05:00','2026-12-18T21:00:00+05:00']);
});

test('new visual slots preserve a legacy morning reservation and skip late slots', () => {
 const existing=[{publishedAt:'2026-12-20T12:00:00+05:00'}];
 assert.deepEqual(allocateReleaseSlots(existing,{now:'2026-12-20T10:00:00+05:00',count:2,releaseKind:'visual-search'}),['2026-12-20T18:00:00+05:00','2026-12-21T12:00:00+05:00']);
 assert.deepEqual(allocateReleaseSlots([],{now:'2026-12-20T17:01:00+05:00',count:1,releaseKind:'visual-search'}),['2026-12-21T12:00:00+05:00']);
 assert.deepEqual(existing,[{publishedAt:'2026-12-20T12:00:00+05:00'}]);
});
