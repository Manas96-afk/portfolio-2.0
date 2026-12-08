import { useEffect, useState } from 'react';
import { useScene } from '../../../../context/SceneContext';
import { CAR_CATALOG, CAR_LINEUPS } from './carCatalog';

const DreamGarageHUD = () => {
    const { currentRoom, exitRequested, isTeleporting } = useScene();
    const [hudState, setHudState] = useState({
        activeWing: 0,
        selectedCar: null,
        runningCarId: null,
    });
    const [vw, setVw] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
    const isPhone = vw < 640;
    const isTablet = vw >= 640 && vw < 1024;
    const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    useEffect(() => {
        const onResize = () => setVw(window.innerWidth);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const handleState = (e) => {
            if (e.detail) {
                setHudState(e.detail);
            }
        };
        window.addEventListener('dream-garage:state', handleState);
        return () => window.removeEventListener('dream-garage:state', handleState);
    }, []);

    if (currentRoom !== 'dream-garage' || exitRequested || isTeleporting) {
        return null;
    }

    const { activeWing, selectedCar, runningCarId } = hudState;

    const emitAction = (type, detail) => {
        window.dispatchEvent(new CustomEvent(`dream-garage:${type}`, { detail }));
    };

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 40,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                alignItems: 'center',
                padding: isPhone
                    ? '10px 10px calc(12px + env(safe-area-inset-bottom, 0px))'
                    : '16px 20px calc(22px + env(safe-area-inset-bottom, 0px))',
                fontFamily: "'CabinSketch', 'Comic Sans MS', cursive, sans-serif",
            }}
        >
            {/* Selected Car Info Card */}
            {selectedCar && (
                <div
                    style={{
                        pointerEvents: 'auto',
                        background: 'rgba(246, 243, 236, 0.94)',
                        border: '2px solid #2b2925',
                        borderRadius: '10px',
                        padding: isPhone ? '10px 12px' : '12px 18px',
                        marginBottom: isPhone ? '8px' : '12px',
                        maxWidth: isPhone ? '100%' : '520px',
                        width: '100%',
                        boxSizing: 'border-box',
                        boxShadow: '4px 4px 0px rgba(43, 41, 37, 0.22)',
                        display: 'flex',
                        flexDirection: isPhone ? 'column' : 'row',
                        alignItems: isPhone ? 'stretch' : 'center',
                        justifyContent: 'space-between',
                        gap: isPhone ? '10px' : '14px',
                        color: '#262420',
                    }}
                >
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: isPhone ? '11px' : '12px', color: '#6b655a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                            {selectedCar.category} · {selectedCar.year}
                        </div>
                        <div style={{ fontSize: isPhone ? '17px' : '20px', fontWeight: 700, lineHeight: 1.15 }}>
                            {selectedCar.name}
                        </div>
                        <div style={{ fontSize: isPhone ? '12px' : '13px', color: '#4a463f', marginTop: '3px' }}>
                            {selectedCar.engine}
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexShrink: 0, width: isPhone ? '100%' : 'auto' }}>
                        <button
                            type="button"
                            onClick={() => emitAction('toggle-engine', selectedCar)}
                            style={{
                                cursor: 'pointer',
                                flex: isPhone ? 1 : 'none',
                                padding: isPhone ? '8px 10px' : '8px 14px',
                                borderRadius: '8px',
                                border: '2px solid #2b2925',
                                background: runningCarId === selectedCar.id ? '#c44536' : '#3b5f8a',
                                color: '#faf8f3',
                                fontFamily: 'inherit',
                                fontWeight: 700,
                                fontSize: isPhone ? '12px' : '13px',
                            }}
                        >
                            {runningCarId === selectedCar.id ? '■ Stop Engine' : '▶ Start Engine'}
                        </button>

                        <button
                            type="button"
                            onClick={() => emitAction('exit-inspect')}
                            style={{
                                cursor: 'pointer',
                                flex: isPhone ? 1 : 'none',
                                padding: isPhone ? '8px 10px' : '8px 12px',
                                borderRadius: '8px',
                                border: '2px solid #2b2925',
                                background: '#ebe6dc',
                                color: '#262420',
                                fontFamily: 'inherit',
                                fontWeight: 700,
                                fontSize: isPhone ? '12px' : '13px',
                            }}
                        >
                            Back to Aisle
                        </button>
                    </div>
                </div>
            )}

            {/* Wing Switcher Bar (All 23 Cars across 3 Wings) */}
            <div
                style={{
                    pointerEvents: 'auto',
                    background: 'rgba(246, 243, 236, 0.92)',
                    border: '2px solid #2b2925',
                    borderRadius: '10px',
                    padding: isPhone ? '6px 8px' : '8px 12px',
                    maxWidth: '100%',
                    boxSizing: 'border-box',
                    boxShadow: '3px 3px 0px rgba(43, 41, 37, 0.2)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: isPhone ? '6px' : '8px',
                }}
            >
                {!isPhone && (
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#4a463f', marginRight: '4px' }}>
                        {CAR_CATALOG.length} Cars:
                    </span>
                )}

                {CAR_LINEUPS.map((wing, idx) => {
                    const isActive = activeWing === idx;
                    return (
                        <button
                            key={wing.id}
                            type="button"
                            onClick={() => emitAction('select-wing', idx)}
                            style={{
                                cursor: 'pointer',
                                padding: isPhone ? '5px 8px' : isTablet ? '6px 10px' : '6px 12px',
                                borderRadius: '6px',
                                border: '1.5px solid #2b2925',
                                background: isActive ? '#c44536' : '#ebe6dc',
                                color: isActive ? '#faf8f3' : '#262420',
                                fontFamily: 'inherit',
                                fontWeight: 700,
                                fontSize: isPhone ? '11px' : '13px',
                                transition: 'background 0.15s ease',
                            }}
                        >
                            {wing.label}
                        </button>
                    );
                })}
            </div>

            <div
                style={{
                    marginTop: '6px',
                    fontSize: isPhone ? '11px' : '12px',
                    textAlign: 'center',
                    maxWidth: '100%',
                    color: '#4a463f',
                    background: 'rgba(250, 248, 243, 0.78)',
                    padding: isPhone ? '2px 8px' : '2px 10px',
                    borderRadius: '6px',
                }}
            >
                {isTouch
                    ? 'Swipe ↑/↓ to walk · Tap a car to inspect & start engine'
                    : 'Scroll or ↑/↓ to walk the aisle · Click a car to inspect & start engine'}
            </div>
        </div>
    );
};

export default DreamGarageHUD;
