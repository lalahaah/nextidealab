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

export const toSlug = (title) => String(title || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

export const buildOutboundUrl = (liveUrl, source, title) => {
    const url = new URL(liveUrl);
    url.searchParams.set('utm_source', source);
    url.searchParams.set('utm_medium', 'hub');
    url.searchParams.set('utm_campaign', 'hub');
    url.searchParams.set('utm_content', toSlug(title));
    return url.href;
};
