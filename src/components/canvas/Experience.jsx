import { useState, useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import InfiniteCorridorManager from './corridor/InfiniteCorridorManager';
import EntranceDoors from './entrance/EntranceDoors';
import EmptyCorridor from './entrance/EmptyCorridor';
import TeleportRoom from './corridor/TeleportRoom';
import RoomWarmup from './corridor/RoomWarmup';
import useInfiniteCamera from '../../hooks/useInfiniteCamera';
import SignSystem from './entrance/SignSystem';
import { useScene } from '../../context/SceneContext';

// === TOP-DOWN LAYOUT DEBUG CAMERA (set enabled: false when done experimenting) ===
const TOP_DOWN_DEBUG = {
    enabled: false,
    position: [12, 34, -54], // [X, Y (height), Z] straight above corridor & Dream Garage
    rotation: [-Math.PI / 2, 0, 0], // Straight down (-Y), screen-up = corridor forward (-Z)
};

// Positioning:
// - Segment -1's SegmentDoors are at Z=15
// - Entrance doors at Z=22 (in front of segment doors)
// - Hero text/Avatar at Z≈5.5
// - Camera starts at Z=28, ends at Z=8 (in front of avatar)
const ENTRANCE_DOORS_Z = 22;

/**
 * Experience Component
 * 
 * Flow:
 * 1. Preloader fades out -> user sees 3D entrance doors
 * 2. Click doors -> they open + camera flies through
 * 3. Behind doors: infinite corridor with the hero text
 */
const Experience = ({ isLoaded, onSceneReady, performanceTier }) => {
    // Use SceneContext for room state
    const { hasEntered, markEntered, enterRoom, isTeleporting, isInRoom, pendingDoorClick } = useScene();

    const { camera } = useThree();

    // Camera control - both scroll and parallax only work after entering.
    // Disable during teleporting to prevent scroll interference
    const { setCameraOverride } = useInfiniteCamera({
        segmentLength: 96,
        scrollSpeed: 0.025,
        parallaxIntensity: 0.4,
        smoothing: 0.06,
        scrollEnabled: hasEntered && !isTeleporting && !isInRoom && !TOP_DOWN_DEBUG.enabled,
        parallaxEnabled: hasEntered && !isTeleporting && !isInRoom && !TOP_DOWN_DEBUG.enabled
    });

    const pressedKeys = useRef(new Set());
    const isDraggingCam = useRef(false);
    const lastMouse = useRef({ x: 0, y: 0 });
    const yawPitch = useRef({ yaw: 0, pitch: -0.95 });

    useEffect(() => {
        window.__FREE_CAM_DEBUG = TOP_DOWN_DEBUG.enabled;
        if (!TOP_DOWN_DEBUG.enabled) return;
        camera.position.set(...TOP_DOWN_DEBUG.position);
        camera.rotation.order = 'YXZ';
        camera.rotation.set(yawPitch.current.pitch, yawPitch.current.yaw, 0);

        const onKeyDown = (e) => pressedKeys.current.add(e.key.toLowerCase());
        const onKeyUp = (e) => pressedKeys.current.delete(e.key.toLowerCase());
        const onPointerDown = (e) => {
            isDraggingCam.current = true;
            lastMouse.current = { x: e.clientX, y: e.clientY };
        };
        const onPointerUp = () => {
            isDraggingCam.current = false;
        };
        const onPointerMove = (e) => {
            if (!isDraggingCam.current) return;
            const dx = e.clientX - lastMouse.current.x;
            const dy = e.clientY - lastMouse.current.y;
            lastMouse.current = { x: e.clientX, y: e.clientY };
            yawPitch.current.yaw -= dx * 0.004;
            yawPitch.current.pitch = THREE.MathUtils.clamp(
                yawPitch.current.pitch - dy * 0.004,
                -Math.PI / 2 + 0.01,
                Math.PI / 2 - 0.01
            );
            camera.rotation.order = 'YXZ';
            camera.rotation.set(yawPitch.current.pitch, yawPitch.current.yaw, 0);
        };

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointermove', onPointerMove);
        return () => {
            window.__FREE_CAM_DEBUG = false;
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointermove', onPointerMove);
            pressedKeys.current.clear();
        };
    }, [camera]);

    useFrame((_, delta) => {
        if (!TOP_DOWN_DEBUG.enabled || pressedKeys.current.size === 0) return;
        const speed = (pressedKeys.current.has('shift') ? 32 : 16) * Math.min(delta, 0.05);
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
        const move = new THREE.Vector3();

        if (pressedKeys.current.has('w') || pressedKeys.current.has('arrowup')) move.addScaledVector(forward, speed);
        if (pressedKeys.current.has('s') || pressedKeys.current.has('arrowdown')) move.addScaledVector(forward, -speed);
        if (pressedKeys.current.has('d') || pressedKeys.current.has('arrowright')) move.addScaledVector(right, speed);
        if (pressedKeys.current.has('a') || pressedKeys.current.has('arrowleft')) move.addScaledVector(right, -speed);
        if (pressedKeys.current.has('e') || pressedKeys.current.has(' ')) move.y += speed;
        if (pressedKeys.current.has('q') || pressedKeys.current.has('c')) move.y -= speed;

        if (move.lengthSq() > 0) {
            camera.position.add(move);
        }
    });

    // NOTE: Camera override is now managed directly by DoorSection.jsx
    // We removed the useEffect that was calling setCameraOverride here because
    // it conflicted with DoorSection's direct control and caused camera jumps.
    // The scrollEnabled/parallaxEnabled props already handle disabling scroll when in room.


    // Handle entrance complete
    const handleEntranceComplete = useCallback(() => {
        markEntered();
    }, [markEntered]);

    // Handle door enter from inside corridor
    const handleDoorEnter = useCallback((doorId) => {
        enterRoom(doorId);
        // console.log('Entering:', doorId);
    }, [enterRoom]);

    // Optimization: Low tier has simpler lighting
    const isLowTier = performanceTier === 'LOW';

    return (
        <>
            {/* === ROOM WARM-UP (pre-renders all rooms off-screen during preloader) === */}
            {/* RoomWarmup mounts all 4 rooms 500 units below, compiles shaders via gl.compile(), 
                then self-destructs and signals onSceneReady. This ensures both corridor segments
                AND room shaders are pre-compiled before the user starts interacting. */}
            <RoomWarmup onWarmupComplete={onSceneReady} isLowTier={isLowTier} />

            {/* === GLOBAL LIGHTING === */}
            {/* <ambientLight intensity={isLowTier ? 2.5 : 2.2} /> */}
            {/* <directionalLight
                position={[5, 10, 5]}
                intensity={0.8}
                color="#acacac"
                castShadow={!isLowTier}
                shadow-mapSize={[1024, 1024]}
            /> */}
            {/* <directionalLight position={[-5, 8, -10]} intensity={0.4} color="#ffffff" /> */}

            {/* === EMPTY CORRIDOR (provides context during entrance) === */}
            {!hasEntered && (
                <EmptyCorridor camera={camera} />
            )}

            {/* === ENTRANCE DOORS (visible until entered) === */}
            {!hasEntered && (
                <EntranceDoors
                    position={[0, 0, ENTRANCE_DOORS_Z]}
                    onComplete={handleEntranceComplete}
                />
            )}

            {/* Separate SignSystem to avoid fragment nesting issues if any */}
            {!hasEntered && (
                <SignSystem position={[0, 0, ENTRANCE_DOORS_Z]} />
            )}

            {/* === INFINITE CORRIDOR (segment -1 SegmentDoors hidden during entrance) === */}
            <InfiniteCorridorManager
                onDoorEnter={handleDoorEnter}
                hideDoorsForSegments={hasEntered ? [] : [-1]} // Hide segment -1's doors until entered
                clipSegmentNeg1={!hasEntered} // Clip segment -1 visualization until entered
                setCameraOverride={setCameraOverride}
            />

            {/* === TELEPORT ROOM (renders room directly during teleportation) === */}
            <TeleportRoom />
        </>
    );
};

export default Experience;

