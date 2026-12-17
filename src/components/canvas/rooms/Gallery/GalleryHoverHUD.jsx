import { useEffect, useState } from 'react';
import { useScene } from '../../../../context/SceneContext';

const GalleryHoverHUD = () => {
    const { currentRoom, exitRequested, isTeleporting } = useScene();
    const [hoveredProject, setHoveredProject] = useState(null);
    const [isLaptop, setIsLaptop] = useState(() =>
        typeof window !== 'undefined'
            ? window.innerWidth >= 1024 && window.matchMedia('(hover: hover)').matches
            : false
    );

    useEffect(() => {
        const updateMedia = () => {
            setIsLaptop(
                window.innerWidth >= 1024 && window.matchMedia('(hover: hover)').matches
            );
        };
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
        !isLaptop ||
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
                bottom: '24px',
                transform: 'translateX(-50%)',
                zIndex: 45,
                pointerEvents: 'none',
                maxWidth: '520px',
                width: 'calc(100vw - 48px)',
                background: 'rgba(253, 251, 247, 0.96)',
                border: '2px solid #1a1a1a',
                borderRadius: '2px 255px 3px 255px / 255px 5px 225px 3px',
                boxShadow: '4px 4px 0px rgba(26, 26, 26, 0.18)',
                padding: '12px 18px',
                color: '#1a1a1a',
                fontFamily: "'Inter', sans-serif",
            }}
        >
            <div
                style={{
                    fontFamily: "'Cabin Sketch', 'Caveat', cursive",
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                    marginBottom: '4px',
                }}
            >
                {hoveredProject.title}
            </div>
            <div
                style={{
                    fontSize: '0.9rem',
                    lineHeight: 1.4,
                    color: '#3a3732',
                }}
            >
                {hoveredProject.description}
            </div>
            <div
                style={{
                    marginTop: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: '#6b655a',
                    letterSpacing: '0.03em',
                    textTransform: 'uppercase',
                }}
            >
                Click card for full details →
            </div>
        </div>
    );
};

export default GalleryHoverHUD;
