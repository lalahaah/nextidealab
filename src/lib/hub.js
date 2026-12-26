// /links 허브의 순수 로직 (유입 채널 판별, 노출 목록, UTM 링크)

export const getSource = (search) => {
    const params = new URLSearchParams(search);
    const source = (params.get('src') || params.get('utm_source') || '').toLowerCase();
    return /^[a-z0-9_-]{1,32}$/.test(source) ? source : 'direct';
};

const toHttpUrl = (value) => {
    try {
        const url = new URL(String(value || '').trim());
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch {
        return null;
    }
};

// Archive 는 숨긴다. url 이 null 이면 "준비중". 공개된 프로젝트를 위로 올리고 그 안의 순서는 유지한다.
export const getHubProjects = (projects) => projects
    .filter(p => p.status !== 'Archive')
    .map(p => ({ ...p, url: toHttpUrl(p.liveUrl) }))
    .sort((a, b) => Number(!a.url) - Number(!b.url));

// "이름 — 설명", "이름: 설명" 형태의 제목은 이름만 사용한다 (GA4 매개변수 값은 100자 제한).
export const toSlug = (title) => String(title || '')
    .split(/\s*[—–|]\s*|:\s+/)[0]
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

export const buildOutboundUrl = (liveUrl, source, title) => {
    const url = new URL(liveUrl);
    const utm = {
        utm_source: source,
        utm_medium: 'hub',
        utm_campaign: 'hub',
        utm_content: toSlug(title),
    };
    Object.entries(utm).forEach(([key, value]) => url.searchParams.set(key, value));
    // Play 스토어는 설치 유입을 referrer 값으로 전달받는다.
    if (url.hostname === 'play.google.com') {
        url.searchParams.set('referrer', new URLSearchParams(utm).toString());
    }
    return url.href;
};
