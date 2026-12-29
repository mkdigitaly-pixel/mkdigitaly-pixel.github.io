import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { allocateReleaseSlots, digitSearchTrial, isDigitSearchTrialDay, dailyReleaseLimit } from '../lib/schedule.mjs';

const now = '2026-12-29T18:00:00+05:00';
test('the approved trial uses exactly seven consecutive 13:00 Moscow slots and preserves the published queue', async () => {
 // Already assigned trial posts are checked by the occupied-slot test below.
 // Exclude them here so the nominal seven-day calendar remains testable after rollout.
 const existing=JSON.parse(await fs.readFile(new URL('../data/articles.json',import.meta.url),'utf8')).filter(a=>a.releaseKind!=='digit-search-trial');
 const before=structuredClone(existing);
 const slots=allocateReleaseSlots(existing,{now,count:7,startDate:digitSearchTrial.startDate,releaseKind:'digit-search-trial'});
 assert.deepEqual(slots,Array.from({length:7},(_,i)=>'2027-01-'+String(5+i).padStart(2,'0')+'T15:00:00+05:00'));
 assert.deepEqual(existing,before);
 assert.ok(slots.every(s=>new Date(new Date(s).getTime()+3*3600000).toISOString().slice(11,16)==='13:00'));
});

test('only one difference slot remains during the trial, with the original pair restored afterwards', () => {
 assert.equal(isDigitSearchTrialDay('2027-01-04'),false);
 assert.equal(isDigitSearchTrialDay('2027-01-05'),true);
 assert.equal(isDigitSearchTrialDay('2027-01-11'),true);
 assert.equal(isDigitSearchTrialDay('2027-01-12'),false);
 assert.deepEqual(allocateReleaseSlots([],{now,count:3,startDate:'2027-01-11',releaseKind:'differences'}),['2027-01-11T21:00:00+05:00','2027-01-12T15:00:00+05:00','2027-01-12T21:00:00+05:00']);
 assert.throws(()=>allocateReleaseSlots([],{now,count:8,startDate:'2027-01-05',releaseKind:'digit-search-trial'}),/No free release slots/);
 assert.throws(()=>allocateReleaseSlots([],{now,count:1,startDate:'2027-01-12',releaseKind:'digit-search-trial'}),/No free release slots/);
});

test('five daily releases remain three hours apart including the following midnight', () => {
 const assigned=[];
 const add=(kind,count,startDate)=>{const slots=allocateReleaseSlots(assigned,{now,count,startDate,releaseKind:kind});assigned.push(...slots.map(publishedAt=>({publishedAt})));return slots;};
 assert.deepEqual(add('visual-search',2,'2027-01-05'),['2027-01-05T12:00:00+05:00','2027-01-05T18:00:00+05:00']);
 add('digit-search-trial',1,'2027-01-05');
 assert.deepEqual(add('differences',1,'2027-01-05'),['2027-01-05T21:00:00+05:00']);
 assert.deepEqual(add('experimental',1,'2027-01-06'),['2027-01-06T00:00:00+05:00']);
 const timestamps=assigned.map(a=>new Date(a.publishedAt).getTime()).sort((a,b)=>a-b);
 assert.ok(timestamps.slice(1).every((t,i)=>t-timestamps[i]===3*3600000));
 assert.equal(dailyReleaseLimit('2027-01-05'),5);
});

test('existing reservations and the one-hour lead time also apply to the trial', () => {
 const old=[{publishedAt:'2027-01-05T15:00:00+05:00'}];
 assert.deepEqual(allocateReleaseSlots(old,{now,count:1,startDate:'2027-01-05',releaseKind:'digit-search-trial'}),['2027-01-06T15:00:00+05:00']);
 assert.deepEqual(old,[{publishedAt:'2027-01-05T15:00:00+05:00'}]);
 assert.deepEqual(allocateReleaseSlots([],{now:'2027-01-05T14:01:00+05:00',count:1,startDate:'2027-01-05',releaseKind:'digit-search-trial'}),['2027-01-06T15:00:00+05:00']);
});
