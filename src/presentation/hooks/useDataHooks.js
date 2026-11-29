import { useState, useEffect } from 'react';
import { FirestoreRepository } from '../../infrastructure/FirestoreRepository';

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
            // 날짜순으로 정렬 (최신순)
            // Firestore 인덱스 에러 방지 및 필드 누락 문서 보호를 위해 클라이언트 사이드 정렬 수행
            const sortedData = newData.length > 0 ? [...newData].sort((a, b) => {
                const getSortTime = (doc) => {
                    // 1. createdAt 우선
                    if (doc.createdAt?.seconds) return doc.createdAt.seconds * 1000;
                    if (doc.createdAt) return new Date(doc.createdAt).getTime();
                    
                    // 2. updatedAt (projects fallback)
                    if (doc.updatedAt?.seconds) return doc.updatedAt.seconds * 1000;
                    if (doc.updatedAt) return new Date(doc.updatedAt).getTime();
                    
                    // 3. date (insights fallback)
                    if (doc.date?.seconds) return doc.date.seconds * 1000;
                    if (doc.date) return new Date(doc.date).getTime();
                    
                    return 0;
                };

                const timeA = getSortTime(a);
                const timeB = getSortTime(b);

                return timeB - timeA; // 내림차순
            }) : defaultValue;
            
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
