import { useState, useEffect } from 'react';
import { FirestoreRepository } from '../../infrastructure/FirestoreRepository';
import { sortByRecency } from '../../lib/sortByRecency';

export const useFirestoreData = (collectionName, defaultValue = [], enabled = true) => {
    const [data, setData] = useState(defaultValue);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!enabled) {
            setData(defaultValue);
            setLoading(false);
            return undefined;
        }
        const repository = new FirestoreRepository(collectionName);
        const unsubscribe = repository.subscribe((newData) => {
            // 최신순 정렬. 인덱스 에러 방지·필드 누락 보호를 위해 클라이언트에서 정렬하고,
            // 날짜 문자열 파싱은 브라우저 차이(Safari)를 피하려 직접 처리한다.
            const sortedData = newData.length > 0 ? sortByRecency(newData) : defaultValue;

            setData(sortedData);
            setLoading(false);
        }, (error) => {
            console.error(`Firestore subscribe failed (${collectionName}):`, error.code || error.message);
            setLoading(false);
        });
        return () => unsubscribe();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [collectionName, enabled]);

    return { data, loading };
};

export const useProjects = () => {
    return useFirestoreData('projects', []);
};

export const useInsights = () => {
    return useFirestoreData('insights', []);
};

// 문의 내역은 관리자만 조회 가능 (firestore.rules) — 관리자일 때만 구독한다.
export const useInquiries = (enabled = false) => {
    return useFirestoreData('inquiries', [], enabled);
};
