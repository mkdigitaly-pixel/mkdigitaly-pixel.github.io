import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {allocateReleaseSlots,isStereogramDay,dailyReleaseLimit,allowedReleaseTimes} from '../lib/schedule.mjs';

test('stereograms recur every three Moscow dates from January 1 with one extra release only',()=>{
 for(const day of ['2027-01-01','2027-01-04','2027-01-07','2027-01-10','2027-02-03']) {
  assert.equal(isStereogramDay(day),true);assert.equal(dailyReleaseLimit(day),6);
  assert.ok(allowedReleaseTimes(day).includes('09:00'));
 }
 for(const day of ['2026-12-31','2027-01-02','2027-01-03','2027-01-05','2027-01-06']) {
  assert.equal(isStereogramDay(day),false);assert.equal(dailyReleaseLimit(day),5);
  assert.ok(!allowedReleaseTimes(day).includes('09:00'));
 }
 assert.equal(isStereogramDay('2027-02-30'),false);
});

test('the first four morning supplements preserve all already assigned articles',async()=>{
 const original=JSON.parse(await fs.readFile(new URL('../data/articles.json',import.meta.url),'utf8'));
 const existing=original.filter(a=>a.releaseKind!=='stereogram'),before=structuredClone(existing);
 const slots=allocateReleaseSlots(existing,{now:'2026-12-31T12:00:00Z',count:4,startDate:'2027-01-01',releaseKind:'stereogram'});
 assert.deepEqual(slots,['2027-01-01T09:00:00+05:00','2027-01-04T09:00:00+05:00','2027-01-07T09:00:00+05:00','2027-01-10T09:00:00+05:00']);
 assert.deepEqual(existing,before);
 assert.ok(slots.every(s=>new Date(Date.parse(s)+3*3600000).toISOString().slice(11,16)==='07:00'));
});

test('six is a hard limit and a reserved morning supplement never duplicates or shifts the core queue',()=>{
 const day='2027-01-01';const full=['00:00','09:00','12:00','15:00','18:00','21:00'].map(t=>({publishedAt:`${day}T${t}:00+05:00`}));
 assert.equal(allocateReleaseSlots(full,{now:'2026-12-31T12:00:00Z',count:1,startDate:day,releaseKind:'stereogram'})[0],'2027-01-04T09:00:00+05:00');
 const late=allocateReleaseSlots([],{now:'2027-01-01T08:30:00+05:00',count:1,startDate:day,releaseKind:'stereogram'});
 assert.equal(late[0],'2027-01-04T09:00:00+05:00');
 const near=[{publishedAt:'2027-01-01T11:00:00+05:00'}];
 assert.equal(allocateReleaseSlots(near,{now:'2026-12-31T12:00:00Z',count:1,startDate:day,releaseKind:'stereogram'})[0],'2027-01-04T09:00:00+05:00');
});

test('stereograms remain separate from the digit trial, standard core slots and the 22:00 experiment',()=>{
 const now='2026-12-31T12:00:00Z';
 assert.equal(allocateReleaseSlots([],{now,count:1,startDate:'2027-01-07',releaseKind:'digit-search-trial'})[0],'2027-01-07T15:00:00+05:00');
 assert.equal(allocateReleaseSlots([],{now,count:1,startDate:'2027-01-07',releaseKind:'differences'})[0],'2027-01-07T21:00:00+05:00');
 assert.equal(allocateReleaseSlots([],{now,count:1,startDate:'2027-01-07',releaseKind:'visual-search'})[0],'2027-01-07T12:00:00+05:00');
 assert.equal(allocateReleaseSlots([],{now,count:1,startDate:'2027-01-08',releaseKind:'experimental'})[0],'2027-01-08T00:00:00+05:00');
});
