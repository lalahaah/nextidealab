import test from 'node:test';
import assert from 'node:assert/strict';
import { getSource, getHubProjects, buildOutboundUrl, toSlug, splitTitle, getPublicProjects } from './hub.js';

test('getSource: src 값을 소문자로, 없거나 이상하면 direct', () => {
    assert.equal(getSource('?src=TikTok'), 'tiktok');
    assert.equal(getSource('?utm_source=youtube'), 'youtube');
    assert.equal(getSource(''), 'direct');
    assert.equal(getSource('?src=<script>'), 'direct');
});

test('getHubProjects: Archive 제외, URL 없거나 http(s)가 아니면 준비중, 공개된 것이 위로', () => {
    const result = getHubProjects([
        { id: 'soon', liveUrl: '' },
        { id: 'old', status: 'Archive', liveUrl: 'https://old.app' },
        { id: 'bad', liveUrl: 'javascript:alert(1)' },
        { id: 'live', liveUrl: ' https://live.app ' },
    ]);
    assert.deepEqual(result.map(p => [p.id, p.url]), [
        ['live', 'https://live.app/'],
        ['soon', null],
        ['bad', null],
    ]);
});

test('buildOutboundUrl: UTM을 붙이고 기존 쿼리와 해시는 유지', () => {
    const url = new URL(buildOutboundUrl('https://a.app/x?ref=1&utm_source=old#top', 'instagram', 'Face Lab 얼굴'));
    assert.equal(url.searchParams.get('ref'), '1');
    assert.equal(url.searchParams.get('utm_source'), 'instagram');
    assert.equal(url.searchParams.get('utm_medium'), 'hub');
    assert.equal(url.searchParams.get('utm_campaign'), 'hub');
    assert.equal(url.searchParams.get('utm_content'), 'face-lab-얼굴');
    assert.equal(url.hash, '#top');
});

test('toSlug: 긴 제목은 구분자 앞의 서비스 이름만 쓴다', () => {
    assert.equal(toSlug('팝업맵 — 지금 열려있는 팝업 지도'), '팝업맵');
    assert.equal(toSlug('VibeRef Clipper: 디자인 레퍼런스 도구'), 'viberef-clipper');
    assert.equal(toSlug('K-Rank Website'), 'k-rank-website');
});

test('buildOutboundUrl: Play 스토어는 referrer 에도 UTM 을 담는다', () => {
    const url = new URL(buildOutboundUrl('https://play.google.com/store/apps/details?id=com.a.b', 'tiktok', 'GolfCast'));
    assert.equal(url.searchParams.get('id'), 'com.a.b');
    assert.equal(url.searchParams.get('referrer'), 'utm_source=tiktok&utm_medium=hub&utm_campaign=hub&utm_content=golfcast');
});

test('splitTitle: 이름과 한 줄 설명으로 나눈다', () => {
    assert.deepEqual(splitTitle('HonestPick — AI 리뷰 플랫폼'), { name: 'HonestPick', tagline: 'AI 리뷰 플랫폼' });
    assert.deepEqual(splitTitle('Clauze: AI 계약서: 검토'), { name: 'Clauze', tagline: 'AI 계약서: 검토' });
    assert.deepEqual(splitTitle('K-Rank Website'), { name: 'K-Rank Website', tagline: '' });
});

test('getHubProjects: 상단 고정은 맨 위, 단 주소 없는 것은 준비중으로 아래', () => {
    const result = getHubProjects([
        { id: 'a', liveUrl: 'https://a.app' },
        { id: 'soon', liveUrl: '', pinned: true },
        { id: 'b', liveUrl: 'https://b.app', pinned: true },
    ]);
    assert.deepEqual(result.map(p => p.id), ['b', 'a', 'soon']);
});

test('getPublicProjects: Archive 는 공개 화면에서 제외', () => {
    assert.deepEqual(getPublicProjects([{ id: 'a' }, { id: 'b', status: 'Archive' }]).map(p => p.id), ['a']);
});
