import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './FirebaseConfig';

export class NotAdminError extends Error {
    constructor() {
        super('not-admin');
        this.name = 'NotAdminError';
    }
}

const SILENT_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

/** 사용자가 직접 창을 닫은 경우처럼 에러 메시지를 보여줄 필요가 없는 실패인지 */
export const isSilentAuthError = (err) => SILENT_CODES.includes(err?.code);

/** 로그인 실패를 화면에 보여줄 한국어 메시지로 변환 */
export const describeAuthError = (err) => {
    if (err instanceof NotAdminError) return '관리자로 등록되지 않은 계정입니다.';
    if (err?.code === 'auth/popup-blocked') return '팝업이 차단되었습니다. 팝업을 허용한 뒤 다시 시도하세요.';
    if (err?.code === 'auth/unauthorized-domain') return '이 도메인이 Firebase 승인된 도메인에 등록되어 있지 않습니다.';
    return 'Google 로그인에 실패했습니다. 잠시 후 다시 시도하세요.';
};

/**
 * Google 로그인 후 `admins/{uid}` 등록 여부를 확인한다.
 * 관리자가 아니면 즉시 로그아웃하고 NotAdminError 를 던진다.
 * (실제 쓰기 권한은 firestore.rules 가 동일 조건으로 서버에서 강제한다.)
 */
export async function signInAsAdmin() {
    const cred = await signInWithPopup(auth, new GoogleAuthProvider());
    const adminDoc = await getDoc(doc(db, 'admins', cred.user.uid));
    if (!adminDoc.exists()) {
        await signOut(auth);
        throw new NotAdminError();
    }
    return cred.user;
}
