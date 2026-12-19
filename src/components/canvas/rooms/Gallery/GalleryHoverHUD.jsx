import { useEffect, useState } from 'react';
import { useScene } from '../../../../context/SceneContext';

const GalleryHoverHUD = () => {
    const { currentRoom, exitRequested, isTeleporting } = useScene();
    const [hoveredProject, setHoveredProject] = useState(null);
    const [vw, setVw] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
    const isPhone = vw < 640;
    const isTouchOrSmall = vw < 1024 || (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches);

    useEffect(() => {
        const updateMedia = () => setVw(window.innerWidth);
        window.addEventListener('resize', updateMedia);
        return () => window.removeEventListener('resize', updateMedia);
    }, []);

    useEffect(() => {
        const onHover = (e) => {
            setHoveredProject(e.detail || null);
        };
        window.addEventListener('gallery:hover', onHover);
        return () => window.removeEventListener('gallery:hover', onHover);
    }, []);

    if (
        currentRoom !== 'gallery' ||
        exitRequested ||
        isTeleporting ||
        !hoveredProject
    ) {
        return null;
    }

    return (
        <div
            style={{
                position: 'fixed',
                left: '50%',
                bottom: isPhone ? 'calc(58px + env(safe-area-inset-bottom, 0px))' : '24px',
                transform: 'translateX(-50%)',
                zIndex: 45,
                pointerEvents: 'none',
                maxWidth: isPhone ? 'calc(100vw - 24px)' : '520px',
                width: isPhone ? 'calc(100vw - 24px)' : 'calc(100vw - 48px)',
                boxSizing: 'border-box',
                background: 'rgba(253, 251, 247, 0.96)',
                border: '2px solid #1a1a1a',
                borderRadius: '2px 255px 3px 255px / 255px 5px 225px 3px',
                boxShadow: '4px 4px 0px rgba(26, 26, 26, 0.18)',
                padding: isPhone ? '10px 14px' : '12px 18px',
                color: '#1a1a1a',
                fontFamily: "'Inter', sans-serif",
            }}
        >
            <div
                style={{
                    fontFamily: "'Cabin Sketch', 'Caveat', cursive",
                    fontSize: isPhone ? '1rem' : '1.15rem',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                    marginBottom: '4px',
                }}
            >
                {hoveredProject.title}
            </div>
            <div
                style={{
                    fontSize: isPhone ? '0.82rem' : '0.9rem',
                    lineHeight: 1.38,
                    color: '#3a3732',
                }}
            >
                {hoveredProject.description}
            </div>
            <div
                style={{
                    marginTop: '6px',
                    fontSize: isPhone ? '0.7rem' : '0.75rem',
                    fontWeight: 600,
                    color: '#6b655a',
                    letterSpacing: '0.03em',
                    textTransform: 'uppercase',
                }}
            >
                {isTouchOrSmall ? 'Tap card for full details →' : 'Click card for full details →'}
            </div>
        </div>
    );
};

export default GalleryHoverHUD;
