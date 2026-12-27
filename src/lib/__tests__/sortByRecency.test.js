import test from 'node:test';
import assert from 'node:assert/strict';
import { toTime, getSortTime, sortByRecency } from '../sortByRecency.js';

test('한국어 로캘 날짜 문자열을 파싱한다', () => {
    assert.equal(toTime('2026. 7. 26.'), Date.UTC(2026, 6, 26));
    assert.equal(toTime('2026. 11. 29.'), Date.UTC(2026, 10, 29));
});

test('Firestore Timestamp, ISO 문자열, 잘못된 값 처리', () => {
    assert.equal(toTime({ seconds: 10 }), 10000);
    assert.equal(toTime('2026-07-26T00:00:00Z'), Date.UTC(2026, 6, 26));
    assert.equal(toTime('not a date'), null);
    assert.equal(toTime(undefined), null);
});

test('날짜 문자열만 있는 글을 최신순으로 정렬한다', () => {
    const docs = [
        { id: 'a', date: '2026. 2. 21.' },
        { id: 'b', date: '2026. 7. 26.' },
        { id: 'c', date: '2026. 4. 10.' },
        { id: 'd', date: '2026. 2. 22.' },
    ];
    assert.deepEqual(sortByRecency(docs).map((d) => d.id), ['b', 'c', 'd', 'a']);
});

test('createdAt이 있는 글과 date만 있는 글이 섞여도 순서가 일관된다', () => {
    const docs = [
        { id: 'old', date: '2026. 5. 5.' },
        { id: 'new', date: '2026. 11. 29.', createdAt: { seconds: Date.UTC(2026, 10, 29) / 1000 } },
        { id: 'mid', date: '2026. 7. 18.' },
    ];
    assert.deepEqual(sortByRecency(docs).map((d) => d.id), ['new', 'mid', 'old']);
});

test('날짜가 없거나 깨진 문서는 맨 뒤로 가고 정렬이 깨지지 않는다', () => {
    const docs = [{ id: 'x' }, { id: 'y', date: 'garbage' }, { id: 'z', date: '2026. 1. 1.' }];
    assert.equal(getSortTime(docs[0]), 0);
    assert.equal(sortByRecency(docs)[0].id, 'z');
});
