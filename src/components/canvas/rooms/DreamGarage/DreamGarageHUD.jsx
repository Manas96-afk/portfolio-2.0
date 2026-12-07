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
                padding: '16px 20px 22px',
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
                        padding: '12px 18px',
                        marginBottom: '12px',
                        maxWidth: '520px',
                        width: '100%',
                        boxShadow: '4px 4px 0px rgba(43, 41, 37, 0.22)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '14px',
                        color: '#262420',
                    }}
                >
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '12px', color: '#6b655a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                            {selectedCar.category} · {selectedCar.year}
                        </div>
                        <div style={{ fontSize: '20px', fontWeight: 700, lineHeight: 1.15 }}>
                            {selectedCar.name}
                        </div>
                        <div style={{ fontSize: '13px', color: '#4a463f', marginTop: '3px' }}>
                            {selectedCar.engine}
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                        <button
                            type="button"
                            onClick={() => emitAction('toggle-engine', selectedCar)}
                            style={{
                                cursor: 'pointer',
                                padding: '8px 14px',
                                borderRadius: '8px',
                                border: '2px solid #2b2925',
                                background: runningCarId === selectedCar.id ? '#c44536' : '#3b5f8a',
                                color: '#faf8f3',
                                fontFamily: 'inherit',
                                fontWeight: 700,
                                fontSize: '13px',
                            }}
                        >
                            {runningCarId === selectedCar.id ? '■ Stop Engine' : '▶ Start Engine'}
                        </button>

                        <button
                            type="button"
                            onClick={() => emitAction('exit-inspect')}
                            style={{
                                cursor: 'pointer',
                                padding: '8px 12px',
                                borderRadius: '8px',
                                border: '2px solid #2b2925',
                                background: '#ebe6dc',
                                color: '#262420',
                                fontFamily: 'inherit',
                                fontWeight: 700,
                                fontSize: '13px',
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
                    padding: '8px 12px',
                    boxShadow: '3px 3px 0px rgba(43, 41, 37, 0.2)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                }}
            >
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#4a463f', marginRight: '4px' }}>
                    {CAR_CATALOG.length} Cars:
                </span>

                {CAR_LINEUPS.map((wing, idx) => {
                    const isActive = activeWing === idx;
                    return (
                        <button
                            key={wing.id}
                            type="button"
                            onClick={() => emitAction('select-wing', idx)}
                            style={{
                                cursor: 'pointer',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                border: '1.5px solid #2b2925',
                                background: isActive ? '#c44536' : '#ebe6dc',
                                color: isActive ? '#faf8f3' : '#262420',
                                fontFamily: 'inherit',
                                fontWeight: 700,
                                fontSize: '13px',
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
                    fontSize: '12px',
                    color: '#4a463f',
                    background: 'rgba(250, 248, 243, 0.78)',
                    padding: '2px 10px',
                    borderRadius: '6px',
                }}
            >
                Scroll or ↑/↓ to walk the aisle · Click a car to inspect · Click START ENGINE pedestal for exhaust audio
            </div>
        </div>
    );
};

export default DreamGarageHUD;
