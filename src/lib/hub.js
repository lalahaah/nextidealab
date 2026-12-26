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

// Archive 는 /links, 홈, 전체 프로젝트 등 모든 공개 화면에서 숨긴다.
export const getPublicProjects = (projects) => projects.filter(p => p.status !== 'Archive');

// url 이 null 이면 "준비중". 순서는 상단 고정 → 공개 → 준비중, 같은 그룹 안에서는 기존 순서 유지.
export const getHubProjects = (projects) => {
    const rank = (p) => (!p.url ? 2 : p.pinned ? 0 : 1);
    return getPublicProjects(projects)
        .map(p => ({ ...p, url: toHttpUrl(p.liveUrl) }))
        .sort((a, b) => rank(a) - rank(b));
};

// "이름 — 설명", "이름: 설명" 형태의 제목을 나눈다.
export const splitTitle = (title) => {
    const text = String(title || '').trim();
    const match = text.match(/^(.+?)(?:\s*[—–|]\s*|:\s+)(.+)$/);
    return match ? { name: match[1], tagline: match[2] } : { name: text, tagline: '' };
};

// 측정값에는 이름만 사용한다 (GA4 매개변수 값은 100자 제한).
export const toSlug = (title) => splitTitle(title).name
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
