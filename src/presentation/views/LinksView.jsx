// 소셜 프로필용 링크 허브 (/links?src=tiktok). 인앱 브라우저를 위해 메인 앱과 분리해서 로딩한다.
import { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { logEvent } from 'firebase/analytics';
import { analytics } from '../../infrastructure/FirebaseConfig';
import { useProjects } from '../hooks/useDataHooks';
import { getSource, getHubProjects, buildOutboundUrl, toSlug, splitTitle } from '../../lib/hub';

const badge = 'shrink-0 text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full border font-bold';
const card = 'flex items-center justify-between gap-4 p-5 rounded-xl border';

export default function LinksView() {
    const { data: projects, loading } = useProjects();
    const source = getSource(window.location.search);
    const items = getHubProjects(projects);
    const analyticsRef = useRef(null);

    useEffect(() => {
        document.title = 'Links | Next Idea Lab';
        analytics.then(instance => { analyticsRef.current = instance; }).catch(() => {});
    }, []);

    const trackClick = (project) => {
        if (!analyticsRef.current) return;
        logEvent(analyticsRef.current, 'hub_click', {
            project: toSlug(project.title),
            traffic_source: source,
        });
    };

    return (
        <main className="min-h-screen bg-slate-950 text-white font-mono bg-dot-pattern px-5 py-10">
            <div className="max-w-md mx-auto flex flex-col gap-3">
                <header className="text-center mb-5">
                    <h1 className="text-[15px] font-bold tracking-[0.25em] uppercase">Next Idea Lab</h1>
                    <p className="text-[13px] text-slate-400 mt-2">아이디어를 직접 만들어 공개합니다.</p>
                </header>

                {loading && <p className="text-center text-slate-500 text-[13px]">불러오는 중…</p>}
                {!loading && items.length === 0 && (
                    <p className="text-center text-slate-500 text-[13px]">목록을 불러오지 못했어요. 아래 전체 사이트를 이용해 주세요.</p>
                )}

                {items.map(project => {
                    const { name, tagline } = splitTitle(project.title);
                    const featured = Boolean(project.pinned && project.url);
                    const body = (
                        <>
                            <div className="min-w-0">
                                <h2 className={`font-bold ${featured ? 'text-[21px] text-cyan-300' : 'text-[17px]'}`}>{name}</h2>
                                <p className="text-[13px] text-slate-400 mt-1 line-clamp-2">{tagline || project.summary || project.description}</p>
                            </div>
                            {project.url ? (
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className={`${badge} bg-cyan-500 border-cyan-500 text-slate-950`}>{project.status || 'Live'}</span>
                                    <ArrowUpRight size={18} className="text-cyan-400" />
                                </div>
                            ) : (
                                <span className={`${badge} border-slate-600 text-slate-500`}>준비중</span>
                            )}
                        </>
                    );
                    return project.url ? (
                        <a
                            key={project.id}
                            href={buildOutboundUrl(project.url, source, project.title)}
                            onClick={() => trackClick(project)}
                            className={`${card} active:bg-[#242424] ${featured ? 'py-7 border-cyan-500/60 bg-cyan-500/10' : 'border-white/10 bg-slate-900/60 hover:border-cyan-500/50'}`}
                        >
                            {body}
                        </a>
                    ) : (
                        <div key={project.id} className={`${card} border-white/5 bg-slate-900/20 opacity-60`}>
                            {body}
                        </div>
                    );
                })}

                <a href="/" className="text-center text-[12px] text-slate-500 hover:text-white mt-6 uppercase tracking-widest">전체 사이트 보기</a>
            </div>
        </main>
    );
}
