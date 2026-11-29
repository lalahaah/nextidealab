import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { signInAsAdmin, describeAuthError, isSilentAuthError } from '../../infrastructure/AdminAuth';
import { cn } from '../components/CommonUI';

// 관리자 인증은 Google 로그인 + Firestore `admins/{uid}` 등록 여부로 판정한다.
// 성공하면 AppContext 의 onAuthStateChanged 가 isAdmin 을 갱신해 화면이 전환된다.
export const AdminAuthView = () => {
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleGoogleLogin = async () => {
        if (loading) return;
        setLoading(true);
        setError('');
        try {
            await signInAsAdmin();
        } catch (err) {
            if (!isSilentAuthError(err)) {
                setError(describeAuthError(err));
                setTimeout(() => setError(''), 4000);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="min-h-screen flex items-center justify-center bg-slate-950 px-6 relative overflow-hidden"
        >
            {/* Background Glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-cyan-500/5 rounded-full blur-[120px]" />

            <div className="w-full max-w-md relative z-10 text-center">
                <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="w-16 h-16 bg-white/5 border border-white/10 rounded-full flex items-center justify-center mx-auto mb-8"
                >
                    <Lock size={24} className="text-cyan-400" />
                </motion.div>

                <h2 className="text-2xl md:text-3xl font-sans font-bold tracking-[0.2em] uppercase text-white mb-3">
                    Restricted Access
                </h2>
                <p className="text-[10px] uppercase font-mono tracking-[0.3em] text-slate-500 mb-12">
                    This area is for Next Idea Lab administrators only.
                </p>

                <div className="space-y-4">
                    <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={loading}
                        className={cn(
                            "w-full py-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold uppercase text-[11px] tracking-[0.2em] rounded-xl transition-all shadow-lg shadow-cyan-500/20 active:scale-[0.98] disabled:opacity-60",
                            error ? "animate-shake" : ""
                        )}
                    >
                        {loading ? 'Verifying...' : 'Sign in with Google'}
                    </button>

                    {error && (
                        <p role="alert" className="text-[11px] font-mono text-red-400">{error}</p>
                    )}
                </div>
            </div>
        </motion.div>
    );
};
