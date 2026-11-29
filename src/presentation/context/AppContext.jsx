import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../../infrastructure/FirebaseConfig';

const AppContext = createContext(null);

// 관리자 판정: 익명 계정이 아니고, Firestore `admins/{uid}` 문서가 존재해야 한다.
// 이 값은 UI 노출용일 뿐이며, 실제 보호는 firestore.rules 가 서버에서 동일 조건으로 강제한다.
async function checkAdmin(user) {
    if (!user || user.isAnonymous) return false;
    try {
        const snap = await getDoc(doc(db, 'admins', user.uid));
        return snap.exists();
    } catch {
        return false;
    }
}

export const AppProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [authReady, setAuthReady] = useState(false);
    const [selectedProject, setSelectedProject] = useState(null);

    useEffect(() => {
        let cancelled = false;
        const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
            if (cancelled) return;
            // 저장된 세션이 없을 때만 익명 로그인 (기존 관리자 세션을 덮어쓰지 않도록)
            if (!nextUser) {
                signInAnonymously(auth).catch(err => console.error('Auth failed:', err));
                return;
            }
            const admin = await checkAdmin(nextUser);
            if (cancelled) return;
            setUser(nextUser);
            setIsAdmin(admin);
            setAuthReady(true);
        });
        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, []);

    return (
        <AppContext.Provider value={{ user, isAdmin, authReady, selectedProject, setSelectedProject }}>
            {children}
        </AppContext.Provider>
    );
};

export const useApp = () => {
    const context = useContext(AppContext);
    if (!context) throw new Error("useApp must be used within AppProvider");
    return context;
};
