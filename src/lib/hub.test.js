import test from 'node:test';
import assert from 'node:assert/strict';
import { getSource, getHubProjects, buildOutboundUrl } from './hub.js';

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
