import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useAudio } from '../../../../context/AudioManager';
import { useScene } from '../../../../context/SceneContext';
import GarageArchitecture from './GarageArchitecture';
import CarBay from './CarBay';
import {
    BAY_POSITIONS,
    CAR_CATALOG,
    CAR_LINEUPS,
    GARAGE_DIMS,
    getCachedGlbUrl,
    getCachedSoundUrl,
    resolveCarGlbUrl,
    resolveCarSoundUrl,
} from './carCatalog';

const AISLE_MIN_Z = -27.0;
const AISLE_MAX_Z = -2.50;

const DreamGarageRoom = ({ showRoom, onReady, isExiting, isWarmup }) => {
    const groupRef = useRef();
    const hasSignaledReady = useRef(false);
    const { camera, size } = useThree();
    const { isTeleporting } = useScene();
    const { globalVolume, isMuted, enableAudio } = useAudio();

    const [activeWing, setActiveWing] = useState(0);
    const [selectedBayInfo, setSelectedBayInfo] = useState(null); // { bay, car }
    const [runningCarId, setRunningCarId] = useState(null);

    // Camera navigation refs
    const [frontDoorClosed, setFrontDoorClosed] = useState(false);
    const cameraControlReady = useRef(false);
    const targetAisleZ = useRef(-2.5);
    const currentLookAt = useRef(new THREE.Vector3());
    const lookAtInitialized = useRef(false);
    const touchStartY = useRef(null);

    // Active engine HTML5 Audio ref
    const engineAudioRef = useRef(null);

    const stopEngineAudio = useCallback(() => {
        if (engineAudioRef.current) {
            engineAudioRef.current.pause();
            engineAudioRef.current.currentTime = 0;
            engineAudioRef.current.onended = null;
            engineAudioRef.current = null;
        }
        setRunningCarId(null);
    }, []);

    // Sync volume with global audio controls
    useEffect(() => {
        if (engineAudioRef.current) {
            engineAudioRef.current.muted = isMuted;
            engineAudioRef.current.volume = isMuted ? 0 : Math.min(1, 0.85 * globalVolume);
        }
    }, [globalVolume, isMuted]);

    // Stop audio and release camera control when exiting
    useEffect(() => {
        if (isExiting || isTeleporting) {
            cameraControlReady.current = false;
            if (engineAudioRef.current) {
                engineAudioRef.current.pause();
                engineAudioRef.current.currentTime = 0;
                engineAudioRef.current.onended = null;
                engineAudioRef.current = null;
            }
        }
    }, [isExiting, isTeleporting]);

    useEffect(() => {
        return () => stopEngineAudio();
    }, [stopEngineAudio]);

    // Signal ready immediately (cars stream in via Suspense)
    useEffect(() => {
        if (showRoom && !hasSignaledReady.current) {
            hasSignaledReady.current = true;
            onReady?.();
        }
    }, [showRoom, onReady]);

    // Enable camera control smoothly right as DoorSection fly-through finishes
    useEffect(() => {
        if (!showRoom || isWarmup || isExiting) {
            cameraControlReady.current = false;
            lookAtInitialized.current = false;
            return;
        }
        const camTimer = setTimeout(() => {
            cameraControlReady.current = true;
            setFrontDoorClosed(true);
        }, 1000);
        return () => {
            clearTimeout(camTimer);
        };
    }, [showRoom, isWarmup, isExiting]);

    // Immediately preload active wing's GLB models & engine sounds as soon as room mounts (during door open)
    useEffect(() => {
        if (!showRoom || isWarmup || isExiting) return;
        const activeCars = CAR_CATALOG.filter((c) => c.lineup === activeWing);
        activeCars.forEach((car) => {
            resolveCarGlbUrl(car.glbFile)
                .then((url) => {
                    if (url) useGLTF.preload(url);
                })
                .catch(() => {});
            resolveCarSoundUrl(car.soundKey).catch(() => {});
        });
    }, [showRoom, activeWing, isWarmup, isExiting]);

    // Wheel, touch, and keyboard navigation down the garage aisle
    useEffect(() => {
        if (!showRoom || isWarmup || isExiting) return;

        const handleWheel = (e) => {
            if (!cameraControlReady.current || selectedBayInfo) return;
            targetAisleZ.current = THREE.MathUtils.clamp(
                targetAisleZ.current - e.deltaY * 0.012,
                AISLE_MIN_Z,
                AISLE_MAX_Z
            );
        };

        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && selectedBayInfo) {
                setSelectedBayInfo(null);
                return;
            }
            if (!cameraControlReady.current || selectedBayInfo) return;
            if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                targetAisleZ.current = Math.max(AISLE_MIN_Z, targetAisleZ.current - 1.6);
            } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                targetAisleZ.current = Math.min(AISLE_MAX_Z, targetAisleZ.current + 1.6);
            }
        };

        const handleTouchStart = (e) => {
            if (e.touches.length === 1) {
                touchStartY.current = e.touches[0].clientY;
            }
        };

        const handleTouchMove = (e) => {
            if (!cameraControlReady.current || selectedBayInfo || touchStartY.current === null) return;
            const dy = touchStartY.current - e.touches[0].clientY;
            touchStartY.current = e.touches[0].clientY;
            targetAisleZ.current = THREE.MathUtils.clamp(
                targetAisleZ.current - dy * 0.035,
                AISLE_MIN_Z,
                AISLE_MAX_Z
            );
        };

        window.addEventListener('wheel', handleWheel, { passive: true });
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('touchstart', handleTouchStart, { passive: true });
        window.addEventListener('touchmove', handleTouchMove, { passive: true });

        return () => {
            window.removeEventListener('wheel', handleWheel);
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('touchstart', handleTouchStart);
            window.removeEventListener('touchmove', handleTouchMove);
        };
    }, [showRoom, isWarmup, isExiting, selectedBayInfo]);

    // Smoothly glide camera in world space using groupRef.localToWorld
    const tempCamPos = useMemo(() => new THREE.Vector3(), []);
    const tempLookPos = useMemo(() => new THREE.Vector3(), []);

    useFrame((_, delta) => {
        if (window.__FREE_CAM_DEBUG) return;
        if (!showRoom || isWarmup || isExiting || !cameraControlReady.current || !groupRef.current) return;

        if (selectedBayInfo) {
            const { bay } = selectedBayInfo;
            const isLeft = bay.side === 'left';
            const bayAngle = Math.PI * 0.14;
            const aspect = size.width / Math.max(size.height, 1);
            const viewDist = aspect < 0.85 ? 7.8 : aspect < 1.15 ? 6.9 : 6.2;
            // Position camera straight in front of the car's pad (perpendicular to its aisle-facing front)
            tempCamPos.set(
                bay.x + (isLeft ? 1 : -1) * viewDist * Math.cos(bayAngle),
                0.75,
                bay.z - viewDist * Math.sin(bayAngle)
            );
            tempLookPos.set(bay.x, -0.35, bay.z);
        } else {
            const aspect = size.width / Math.max(size.height, 1);
            const isNarrow = aspect < 0.85;
            tempCamPos.set(0, isNarrow ? 1.65 : 1.35, targetAisleZ.current);
            tempLookPos.set(0, isNarrow ? 0.65 : 1.05, targetAisleZ.current - 16);
        }

        groupRef.current.localToWorld(tempCamPos);
        groupRef.current.localToWorld(tempLookPos);

        const lerpAlpha = 1 - Math.exp(-4.5 * Math.min(delta, 0.05));
        camera.position.lerp(tempCamPos, lerpAlpha);

        if (!lookAtInitialized.current) {
            camera.getWorldDirection(currentLookAt.current);
            currentLookAt.current.multiplyScalar(16).add(camera.position);
            lookAtInitialized.current = true;
        }
        currentLookAt.current.lerp(tempLookPos, lerpAlpha);
        camera.lookAt(currentLookAt.current);
    });

    const handleToggleEngine = useCallback(
        async (car) => {
            enableAudio();
            if (runningCarId === car.id) {
                stopEngineAudio();
                return;
            }
            stopEngineAudio();
            setRunningCarId(car.id);

            const url = getCachedSoundUrl(car.soundKey) || (await resolveCarSoundUrl(car.soundKey));
            if (!url) {
                setRunningCarId(null);
                return;
            }

            const audio = new Audio(url);
            audio.muted = isMuted;
            audio.volume = isMuted ? 0 : Math.min(1, 0.85 * globalVolume);
            audio.onended = () => {
                setRunningCarId((curr) => (curr === car.id ? null : curr));
                if (engineAudioRef.current === audio) {
                    engineAudioRef.current = null;
                }
            };
            engineAudioRef.current = audio;
            audio.play().catch((err) => {
                console.warn('Engine audio playback blocked:', err);
                setRunningCarId(null);
            });
        },
        [enableAudio, runningCarId, stopEngineAudio, isMuted, globalVolume]
    );

    const handleInspect = useCallback((bay, car) => {
        setSelectedBayInfo((curr) => (curr?.car?.id === car.id ? null : { bay, car }));
    }, []);

    const handleSelectWing = useCallback(
        (wingIdx) => {
            if (wingIdx === activeWing) return;
            stopEngineAudio();
            setSelectedBayInfo(null);
            // Release previous wing's GLB cache so Wing II / Wing III models never run out of GPU/browser memory
            CAR_CATALOG.filter((c) => c.lineup === activeWing).forEach((car) => {
                const cachedUrl = getCachedGlbUrl(car.glbFile);
                if (cachedUrl) {
                    useGLTF.clear(cachedUrl);
                }
            });
            setActiveWing(wingIdx);
            targetAisleZ.current = -2.5;
        },
        [activeWing, stopEngineAudio]
    );

    const wingCars = useMemo(
        () => CAR_CATALOG.filter((car) => car.lineup === activeWing),
        [activeWing]
    );

    // Sync state to DOM HUD (mounted outside <Canvas> in App.jsx)
    useEffect(() => {
        if (isWarmup || !showRoom) return;
        window.dispatchEvent(
            new CustomEvent('dream-garage:state', {
                detail: {
                    activeWing,
                    selectedCar: selectedBayInfo?.car || null,
                    runningCarId,
                },
            })
        );
    }, [activeWing, selectedBayInfo, runningCarId, isWarmup, showRoom]);

    // Listen to DOM HUD actions
    useEffect(() => {
        if (isWarmup || !showRoom) return;
        const onWing = (e) => handleSelectWing(e.detail);
        const onToggle = (e) => handleToggleEngine(e.detail);
        const onExitInspect = () => setSelectedBayInfo(null);

        window.addEventListener('dream-garage:select-wing', onWing);
        window.addEventListener('dream-garage:toggle-engine', onToggle);
        window.addEventListener('dream-garage:exit-inspect', onExitInspect);
        return () => {
            window.removeEventListener('dream-garage:select-wing', onWing);
            window.removeEventListener('dream-garage:toggle-engine', onToggle);
            window.removeEventListener('dream-garage:exit-inspect', onExitInspect);
        };
    }, [isWarmup, showRoom, handleSelectWing, handleToggleEngine]);

    const aspect = size.width / Math.max(size.height, 1);
    const isNarrow = aspect < 0.85;
    const responsiveBays = useMemo(
        () =>
            isNarrow
                ? BAY_POSITIONS.map((bay) => ({
                      ...bay,
                      x: bay.x * 0.62,
                      z: bay.z - 1.5,
                  }))
                : BAY_POSITIONS,
        [isNarrow]
    );

    if (!showRoom) return null;

    const activeWingMeta = CAR_LINEUPS[activeWing];

    return (
        <group ref={groupRef}>
                {/* Garage Lighting & Subtle Studio Reflections */}
                <ambientLight intensity={1.15} color="#fffcf5" />
                <hemisphereLight args={['#ffffff', '#dfd8ca', 0.95]} />
                <directionalLight position={[6, 12, -8]} intensity={1.35} color="#fffaf0" />
                <directionalLight position={[-8, 10, -22]} intensity={0.85} color="#f5f8ff" />
                {!isWarmup && (
                    <Environment resolution={64} frames={1}>
                        <Lightformer form="rect" intensity={1.1} position={[0, 10, -14]} rotation={[Math.PI / 2, 0, 0]} scale={[26, 34, 1]} color="#ffffff" />
                        <Lightformer form="rect" intensity={0.85} position={[-14, 4, -14]} rotation={[0, Math.PI / 2, 0]} scale={[28, 8, 1]} color="#ffffff" />
                        <Lightformer form="rect" intensity={0.85} position={[14, 4, -14]} rotation={[0, -Math.PI / 2, 0]} scale={[28, 8, 1]} color="#ffffff" />
                    </Environment>
                )}

                {/* Sketch-Style Garage Shell & Details */}
                <GarageArchitecture
                    isWarmup={isWarmup}
                    closeFrontDoor={frontDoorClosed && !isExiting}
                    activeWingLabel={`${activeWingMeta.label} (${wingCars.length} of ${CAR_CATALOG.length} builds)`}
                />

                {/* 8 Display Bays (4 Left, 4 Right) */}
                {responsiveBays.map((bay, idx) => {
                    const car = wingCars[idx] || null;
                    return (
                        <CarBay
                            key={`${activeWing}-${bay.id}`}
                            bay={bay}
                            car={car}
                            floorY={GARAGE_DIMS.floorY}
                            isWarmup={isWarmup}
                            isRunning={car ? runningCarId === car.id : false}
                            isSelected={car ? selectedBayInfo?.car?.id === car.id : false}
                            onToggleEngine={handleToggleEngine}
                            onInspect={handleInspect}
                        />
                    );
                })}
        </group>
    );
};

export default DreamGarageRoom;
