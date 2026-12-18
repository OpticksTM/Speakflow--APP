import { useEffect, useRef, useState } from 'react';

const fallback = import.meta.env.BASE_URL + 'speakflow-mascot.webp';

export default function MascotPeek({ phase }) {
    const hostRef = useRef(null);
    const sceneRef = useRef(null);
    const phaseRef = useRef(phase);
    const [hasScene, setHasScene] = useState(false);

    useEffect(() => {
        phaseRef.current = phase;
        sceneRef.current?.setPhase(phase);
    }, [phase]);

    useEffect(() => {
        let active = true;
        const host = hostRef.current;
        import('./mascotScene').then(({ createMascotScene }) => {
            if (!active) return;
            sceneRef.current = createMascotScene(host, phaseRef.current, () => setHasScene(false));
            setHasScene(true);
        }).catch(() => {
            if (active) setHasScene(false);
        });

        return () => {
            active = false;
            sceneRef.current?.dispose();
            sceneRef.current = null;
        };
    }, []);

    return (
        <div
            aria-hidden="true"
            data-mascot-phase={phase}
            data-mascot-renderer={hasScene ? 'webgl' : 'fallback'}
            className="pointer-events-none relative size-13 shrink-0 overflow-hidden drop-shadow-[0_3px_3px_rgba(3,11,16,0.3)] sm:size-[76px]"
        >
            {!hasScene && (
                <img src={fallback} alt="" className="absolute inset-0 size-full object-contain" />
            )}
            <div ref={hostRef} className="absolute inset-0 [&>canvas]:block [&>canvas]:size-full" style={{ visibility: hasScene ? 'visible' : 'hidden' }} />
        </div>
    );
}
