// 최신순 정렬 유틸.
// 브라우저(특히 Safari)는 "2026. 7. 26." 같은 한국어 로캘 문자열을 new Date()로 파싱하지 못해
// NaN이 되고, 그러면 정렬 비교가 깨져 순서가 뒤죽박죽이 된다. 직접 파싱해 이를 막는다.

const KO_DATE = /^\s*(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})\.?\s*$/;

// Firestore Timestamp, Date, ISO 문자열, "YYYY. M. D." 문자열 → epoch ms. 해석 불가면 null.
export const toTime = (value) => {
    if (value == null || value === '') return null;
    if (typeof value === 'object') {
        if (typeof value.seconds === 'number') return value.seconds * 1000;
        if (typeof value.toMillis === 'function') return value.toMillis();
        if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
        return null;
    }
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value === 'string') {
        const m = KO_DATE.exec(value);
        if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        const t = new Date(value).getTime();
        return Number.isNaN(t) ? null : t;
    }
    return null;
};

// createdAt → updatedAt → date 순으로 해석 가능한 첫 값을 사용한다. 없으면 0.
export const getSortTime = (doc) => {
    for (const key of ['createdAt', 'updatedAt', 'date']) {
        const t = toTime(doc?.[key]);
        if (t !== null) return t;
    }
    return 0;
};

export const sortByRecency = (docs) => [...docs].sort((a, b) => getSortTime(b) - getSortTime(a));
