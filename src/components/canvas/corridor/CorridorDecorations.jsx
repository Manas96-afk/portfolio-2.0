import { useMemo, useState, useRef, useEffect } from 'react';
import { useTexture, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import '../shaders/RevealMaterial';
import { isTouchDevice } from '../../../utils/deviceDetect';
import { CORRIDOR_PALETTE } from '../../../config/corridorPalette';
import { useScene } from '../../../context/SceneContext';

const tempPos = new THREE.Vector3();
const tempRot = new THREE.Quaternion();
const tempScale = new THREE.Vector3();
const tempCamDir = new THREE.Vector3();
const tempEuler = new THREE.Euler();
const tempQuat = new THREE.Quaternion();

const CABIN_SKETCH_URL = '/fonts/CabinSketch-Regular.ttf';

const PictureContent = ({ imagePath, imagePaintedPath, width, height, isPainted, tint = CORRIDOR_PALETTE.propPink }) => {
    const texture = useTexture(imagePath);
    // Render nothing if no painted path, but we still call the hook unconditionally to respect hook rules
    const paintedTexture = useTexture(imagePaintedPath || imagePath);

    const materialRef = useRef();

    useEffect(() => {
        if (!materialRef.current || !imagePaintedPath) return;

        if (isPainted) {
            gsap.to(materialRef.current, {
                uProgress: 1.0,
                duration: 0.8,
                ease: 'power2.out',
                overwrite: true
            });
        } else {
            gsap.to(materialRef.current, {
                uProgress: 0.0,
                duration: 0.5,
                ease: 'power2.out',
                overwrite: true
            });
        }
    }, [isPainted, imagePaintedPath]);

    return (
        <group position={[0, 0, 0.01]}> 
            {imagePaintedPath && (
                <mesh position={[0, 0, -0.001]}>
                    <planeGeometry args={[width, height]} />
                    <meshBasicMaterial color="#e0e0e0"
                        map={paintedTexture}
                        transparent={true}
                        alphaTest={0.5}
                        side={THREE.DoubleSide}
                        roughness={0.9}
                    />
                </mesh>
            )}
            <mesh position={[0, 0, 0]}>
                <planeGeometry args={[width, height]} />
                {imagePaintedPath ? (
                    <revealMaterial color={tint}
                        ref={materialRef}
                        map={texture}
                        transparent={true}
                        alphaTest={0.1}
                        side={THREE.DoubleSide}
                        roughness={0.9}
                        uProgress={0.0}
                    />
                ) : (
                    <meshBasicMaterial color={tint}
                        map={texture}
                        transparent={true}
                        alphaTest={0.1}
                        side={THREE.DoubleSide}
                        roughness={0.5}
                    />
                )}
            </mesh>
        </group>
    );
};

const InspectableFrame = ({ frame, wallX, frameTexture, framePaintedTexture, CABIN_SKETCH_URL, setCameraOverride }) => {
    const { camera, viewport } = useThree();
    const { isInRoom, isTeleporting } = useScene();
    const groupRef = useRef();
    const frameMaterialRef = useRef();
    const framePaintedRef = useRef();
    const compileFramesRef = useRef(0);
    const hideDelayRef = useRef();

    const originalPos = useMemo(() => new THREE.Vector3(
        frame.side === 'left' ? -wallX + (frame.offsetFromWall || 0) : wallX - (frame.offsetFromWall || 0),
        frame.y,
        frame.z
    ), [frame, wallX]);

    const originalRot = useMemo(() => new THREE.Euler(
        0, frame.side === 'left' ? Math.PI / 2 : -Math.PI / 2, 0
    ), [frame.side]);

    const [isHovered, setIsHovered] = useState(false);
    const [isInspected, setIsInspected] = useState(false);

    const isTouch = useMemo(() => isTouchDevice(), []);
    const isMobile = viewport.width < 5 || viewport.aspect < 0.8 || isTouch;

    useEffect(() => {
        return () => {
            if (isInspected) {
                window.__IS_INSPECTING_FRAME = false;
                if (setCameraOverride) setCameraOverride(false);
                window.dispatchEvent(new CustomEvent('inspectChange', { detail: false }));
            }
        };
    }, [isInspected, setCameraOverride]);

    // Auto-close inspected display if entering a room or teleporting
    useEffect(() => {
        if ((isInRoom || isTeleporting) && isInspected) {
            setIsInspected(false);
            window.__IS_INSPECTING_FRAME = false;
            if (setCameraOverride) setCameraOverride(false);
            window.dispatchEvent(new CustomEvent('inspectChange', { detail: false }));
        }
    }, [isInRoom, isTeleporting, isInspected, setCameraOverride]);

    useEffect(() => {
        if (isHovered && !isMobile) document.body.style.cursor = 'pointer';
        else document.body.style.cursor = 'auto';
    }, [isHovered, isMobile]);

    useEffect(() => {
        if (!frameMaterialRef.current) return;

        // isTouchDevice() called inline: stable, and keeps the dep array honest
        const shouldBePainted = isHovered || isInspected || isTouchDevice(); // touch: colored by default

        if (shouldBePainted) {
            if (hideDelayRef.current) hideDelayRef.current.kill();
            if (framePaintedRef.current) framePaintedRef.current.visible = true;

            gsap.to(frameMaterialRef.current, {
                uProgress: 1.0,
                duration: 0.8,
                ease: 'power2.out',
                overwrite: true
            });
        } else {
            gsap.to(frameMaterialRef.current, {
                uProgress: 0.0,
                duration: 0.5,
                ease: 'power2.out',
                overwrite: true
            });

            hideDelayRef.current = gsap.delayedCall(0.55, () => {
                if (framePaintedRef.current) framePaintedRef.current.visible = false;
            });
        }

        return () => {
            if (hideDelayRef.current) hideDelayRef.current.kill();
        };
    }, [isHovered, isInspected]);

    useFrame((state, delta) => {
        if (!groupRef.current) return;

        if (compileFramesRef.current < 2) {
            compileFramesRef.current++;
            if (compileFramesRef.current === 2) {
                if (!isTouch && !isHovered && !isInspected && framePaintedRef.current) {
                    framePaintedRef.current.visible = false;
                }
            }
        }

        if (isInspected) {
            camera.getWorldDirection(tempCamDir);

            // Obliczamy responsywny dystans (fluid responsive)
            // clamp(1.5, 2.8)
            const baseDistance = 1.3;
            const aspectOffset = Math.max(0, 1.8 - viewport.aspect) * 1.5;
            const distance = Math.min(2.8, Math.max(1.5, baseDistance + aspectOffset));

            tempPos.copy(camera.position).add(tempCamDir.multiplyScalar(distance));

            tempRot.copy(camera.quaternion);

            // Efekt "3D Karty" na podstawie myszki
            // Na touch state.pointer zostaje w miejscu ostatniego tapu
            const tiltX = isMobile ? 0 : -state.pointer.y * 0.3;
            const tiltY = isMobile ? 0 : state.pointer.x * 0.3;
            tempEuler.set(tiltX, tiltY, 0);
            tempQuat.setFromEuler(tempEuler);

            tempRot.multiply(tempQuat);

            tempScale.set(1.2, 1.2, 1.2);
        } else {
            tempPos.copy(originalPos);
            tempRot.setFromEuler(originalRot);
            tempScale.set(1, 1, 1);
        }

        const factor = delta * 6;
        groupRef.current.position.lerp(tempPos, factor);
        groupRef.current.quaternion.slerp(tempRot, factor);
        groupRef.current.scale.lerp(tempScale, factor);
    });

    return (
        <group
            ref={groupRef}
            position={originalPos}
            rotation={originalRot}
        >
            {/* INVISIBLE HITBOX to catch pointer events smoothly and prevent raycaster from jumping between meshes */}
            <mesh
                position={[0, 0, 0.05]}
                onClick={(e) => {
                    e.stopPropagation();
                    setIsInspected((prev) => {
                        const next = !prev;
                        window.__IS_INSPECTING_FRAME = next;
                        if (setCameraOverride) setCameraOverride(next);
                        window.dispatchEvent(new CustomEvent('inspectChange', { detail: next }));
                        return next;
                    });
                    setIsHovered(false);
                }}
                onPointerEnter={(e) => {
                    e.stopPropagation();
                    if (!isInspected && !isMobile) setIsHovered(true);
                }}
                onPointerLeave={(e) => {
                    e.stopPropagation();
                    setIsHovered(false);
                }}
            >
                <planeGeometry args={[frame.width, frame.height]} />
                <meshBasicMaterial color="#e0e0e0" transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* RAMKA PAINTED (behind sketch) */}
            {!frame.hideFrame && (
                <mesh ref={framePaintedRef} position={[0, 0, -0.001]} scale={[0.98, 0.98, 1]}>
                    <planeGeometry args={[frame.width, frame.height]} />
                    <meshBasicMaterial color="#e0e0e0"
                        map={framePaintedTexture}
                        transparent={true}
                        alphaTest={0.5}
                        side={THREE.DoubleSide}
                        roughness={0.9}
                    />
                </mesh>
            )}

            {/* RAMKA SKETCH OVERLAY (front) */}
            {!frame.hideFrame && (
                <mesh position={[0, 0, 0]}>
                    <planeGeometry args={[frame.width, frame.height]} />
                    <revealMaterial color={CORRIDOR_PALETTE.propPeach}
                        ref={frameMaterialRef}
                        map={frameTexture}
                        transparent={true}
                        alphaTest={0.1}
                        side={THREE.DoubleSide}
                        roughness={0.9}
                        uProgress={0.0}
                    />
                </mesh>
            )}

            {/* 3D shelf backing depth when rendered as a wall-mounted shelf */}
            {frame.hideFrame && (
                <mesh position={[0, 0, -0.025]}>
                    <boxGeometry args={[frame.width, frame.height, 0.06]} />
                    <meshBasicMaterial color={frame.shelfColor || '#c89c68'} />
                </mesh>
            )}

            
            {frame.image && (
                <PictureContent
                    imagePath={frame.image}
                    imagePaintedPath={!isTouch ? frame.imagePainted : null}
                    width={frame.imageWidth || frame.width * 0.7}
                    height={frame.imageHeight || frame.height * 0.7}
                    isPainted={isHovered || isInspected}
                    tint={frame.imageTint}
                />
            )}

            {/* PODPIS */}
            {frame.signature && (
                <Text
                    position={[
                        frame.signatureX !== undefined ? frame.signatureX : (frame.width / 2 - 0.1),
                        frame.signatureY !== undefined ? frame.signatureY : (-frame.height / 2 + 0.15),
                        0.02
                    ]}
                    fontSize={frame.signatureSize || 0.12}
                    font={CABIN_SKETCH_URL}
                    color={frame.signatureColor || "#333333"}
                    anchorX="center"
                    anchorY="middle"
                >
                    {frame.signature}
                </Text>
            )}
        </group>
    );
};

const CorridorDecorations = ({ segmentLength, zOffset, corridorWidth = 4, corridorHeight = 3.5, zClip = 100000, setCameraOverride }) => {

    const wallX = corridorWidth / 2 - 0.01;
    const floorY = -corridorHeight / 2;
    const ceilingY = corridorHeight / 2;

    // Touch: the frame border shows its painted (colored) version by default,
    // so the sketch overlay map is never needed there (swap for memory).
    const isTouch = isTouchDevice();
    const dummyTex = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    // =============================================
    // TEKSTURY DEKORACJI
    // =============================================
    const frameTexture = useTexture(isTouch ? dummyTex : '/textures/corridor/ramkanazdjecieduza.webp');
    const framePaintedTexture = useTexture('/textures/corridor/ramkanazdjecieduza_painted.webp');
    const standingFrameTexture = useTexture('/textures/corridor/ramkanazdjeciemala.webp');
    const treeTexture = useTexture('/textures/corridor/drzewkowdoniczce.webp');
    const grateTexture = useTexture('/textures/corridor/kratkawentylacyjna.webp');
    const flowerTexture = useTexture('/textures/corridor/kwiatekwdoniczce.webp');

    // Tekstury lamp
    const lampGrilleTexture = useTexture('/textures/corridor/kratanalampy.webp');
    // lampGrilleTexture.wrapS = lampGrilleTexture.wrapT = THREE.RepeatWrapping; 
    // lampGrilleTexture.repeat.set(1, 1);

    const lampSideTexture = useTexture('/textures/corridor/bokilampy.webp');
    lampSideTexture.wrapS = lampSideTexture.wrapT = THREE.RepeatWrapping;
    lampSideTexture.repeat.set(1, 1);

    const lights = useMemo(() => {
        const items = [];
        const LIGHT_SPACING = 15;
        const LIGHT_START_OFFSET = -5;

        const startZ = zOffset + LIGHT_START_OFFSET;
        const endZ = zOffset - segmentLength + 10;

        for (let z = startZ; z > endZ; z -= LIGHT_SPACING) {
            items.push({ z });
        }
        return items;
    }, [segmentLength, zOffset]);

    // =============================================
    // =============================================
    //
    // - side: 'left' lub 'right'
    // - width/height: rozmiar ramki
    const frames = useMemo(() => [
        {
            z: zOffset - 10,
            side: 'right',
            width: 2.5,
            height: 2.5 / 1.785,     // Legacy ratio 3200x1792
            y: 0.3,
            id: 'frame-1',
            // Custom setup for "rysuneknaobraz1.png"
            image: '/textures/corridor/rysuneknaobraz1.webp',
            imageWidth: 1.4885,
            imageHeight: 0.979,
            imageTint: '#ffffff',
            offsetFromWall: 0.1,
        },
        {
            z: zOffset - 25,
            side: 'left',
            width: 2.5,
            height: 2.5 / 1.785,
            y: 0.2,
            id: 'frame-2',
            image: '/textures/corridor/rysuneknaobrazek3.webp',
            imageWidth: 1.7,
            imageHeight: 1,
            offsetFromWall: 0.1
        },
        {
            z: zOffset - 40,
            side: 'right',
            width: 2.5,
            height: 2.5 / 1.785,
            y: 0.25,
            id: 'frame-3',
            signature: "Empty canvas!\nWant your art here?\nContact me!",
            signatureX: 0,
            signatureY: 0,
            signatureSize: 0.12,
            signatureColor: '#333333'
        },
        {
            z: zOffset - 55,
            side: 'left',
            width: 2.5,
            height: 2.5 / 1.785,
            y: 0.35,
            id: 'frame-4',
            signature: "Empty canvas!\nWant your art here?\nContact me!",
            signatureX: 0,
            signatureY: 0,
            signatureSize: 0.12,
            signatureColor: '#333333'
        },
        {
            z: zOffset - 64,         // Corridor left wall directly opposite DREAM GARAGE gate (relZ -66 -> zOffset - 64)
            side: 'left',
            width: 1.85,
            height: 1.85,
            y: 0.25,
            id: 'frame-5',
            hideFrame: true,         // Render directly as a wall-mounted Hot Wheels shelf (no picture frame)
            shelfColor: '#c89c68',
            image: '/textures/garage/hotwheels_display_painted.png',
            imageWidth: 1.85,
            imageHeight: 1.85,
            imageTint: '#ffffff',
            offsetFromWall: 0.1,
        },
    ], [zOffset]);

    // =============================================
    // TABLE
    // =============================================
    const woodTexture = useTexture('/textures/corridor/texturadrewnadonozekbiurka.webp');
    const tableTopTexture = useTexture('/textures/corridor/gorastolika.webp');

    // Cabinet textures
    const cabinetFrontTexture = useTexture('/textures/corridor/szafkaprzod.webp');
    const cabinetRestTexture = useTexture('/textures/corridor/szafkaprzodgora.webp');

    const legTexture = useMemo(() => {
        const tex = woodTexture.clone();
        tex.rotation = Math.PI / 2;
        tex.center.set(0.5, 0.5);
        return tex;
    }, [woodTexture]);

    // Table configuration
    const tableConfig = useMemo(() => ({
        z: zOffset - 35,
        width: 2.0,
        depth: 0.8,
        height: 1.0,
        legRadius: 0.08,
        topThickness: 0.08,
        x: -wallX + 0.42,
    }), [zOffset, wallX]);

    return (
        <group>
            {/* === LAMPY SUFITOWE === */}
            {lights.filter(light => light.z <= zClip).map((light, i) => {
                lampGrilleTexture.wrapS = lampGrilleTexture.wrapT = THREE.ClampToEdgeWrapping;
                lampSideTexture.wrapS = lampSideTexture.wrapT = THREE.ClampToEdgeWrapping;

                return (
                    <group key={`light-${i}`} position={[0, ceilingY, light.z]}>
                        
                        
                        <mesh position={[0, -0.03, 0]}>
                            <boxGeometry args={[2.0, 0.06, 0.5]} />

                            {/* Short sides (Right/Left) */}
                            <meshBasicMaterial attach="material-0" color="#e8e8e8" roughness={0.6} />
                            <meshBasicMaterial attach="material-1" color="#e8e8e8" roughness={0.6} />

                            {/* Top (Hidden) */}
                            <meshBasicMaterial attach="material-2" color="#d0d0d0" roughness={0.8} />

                            
                            <meshBasicMaterial
                                attach="material-3"
                                map={lampGrilleTexture}
                                transparent={true}
                                alphaTest={0.1}
                                side={THREE.DoubleSide}
                                color={CORRIDOR_PALETTE.propCream}
                                roughness={0.5}
                            />

                            {/* Long sides (Front/Back) - Side Texture */}
                            <meshBasicMaterial color={CORRIDOR_PALETTE.propCream} attach="material-4" map={lampSideTexture} roughness={0.6} />
                            <meshBasicMaterial color={CORRIDOR_PALETTE.propCream} attach="material-5" map={lampSideTexture} roughness={0.6} />
                        </mesh>

                        
                        <mesh
                            position={[0, -0.059, 0]}
                            rotation={[-Math.PI / 2, 0, 0]}
                        >
                            <planeGeometry args={[1.9, 0.4]} />
                            <meshBasicMaterial
                                color="#ffffff"
                                toneMapped={false}
                                side={THREE.DoubleSide}
                            />
                        </mesh>

                        
                        {/* <pointLight
                            position={[0, -1.5, 0]}
                            distance={6}
                            intensity={0.8}
                            color="#ffffff"
                            decay={2}
                        /> */}
                    </group>
                );
            })}

            
            <group position={[tableConfig.x, floorY, tableConfig.z]} rotation={[0, Math.PI / 2, 0]}>
                {/* Table legs */}
                {[
                    [-tableConfig.width / 2 + 0.1, -tableConfig.depth / 2 + 0.1],
                    [tableConfig.width / 2 - 0.1, -tableConfig.depth / 2 + 0.1],
                    [-tableConfig.width / 2 + 0.1, tableConfig.depth / 2 - 0.1],
                    [tableConfig.width / 2 - 0.1, tableConfig.depth / 2 - 0.1],
                ].map((pos, i) => (
                    <mesh key={`leg-${i}`} position={[pos[0], tableConfig.height / 2, pos[1]]}>
                        <boxGeometry args={[tableConfig.legRadius * 2, tableConfig.height, tableConfig.legRadius * 2]} />
                        <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} map={legTexture} roughness={0.8} />
                    </mesh>
                ))}

                {/* Tabletop */}
                <mesh position={[0, tableConfig.height + tableConfig.topThickness / 2, 0]}>
                    <boxGeometry args={[tableConfig.width, tableConfig.topThickness, tableConfig.depth]} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-0" map={woodTexture} /> {/* Right */}
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-1" map={woodTexture} /> {/* Left */}
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-2" map={tableTopTexture} roughness={0.5} /> {/* Top */}
                    <meshBasicMaterial attach="material-3" color={CORRIDOR_PALETTE.propPeach} />   {/* Bottom */}
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-4" map={woodTexture} /> {/* Front */}
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-5" map={woodTexture} /> {/* Back */}
                </mesh>

                {/* KWIATEK NA STOLE */}
                <mesh
                    position={[0, tableConfig.height + tableConfig.topThickness + 0.2, 0]} // Na blacie
                    rotation={[0, -Math.PI / 4, 0]}
                >
                    <planeGeometry args={[0.3, 0.3 / 0.758]} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPink}
                        map={flowerTexture}
                        transparent={true}
                        alphaTest={0.1}
                        side={THREE.DoubleSide}
                        roughness={0.8}
                    />
                </mesh>
            </group>

            
            {frames.map((frame) => (
                <InspectableFrame
                    key={frame.id}
                    frame={frame}
                    wallX={wallX}
                    frameTexture={frameTexture}
                    framePaintedTexture={framePaintedTexture}
                    CABIN_SKETCH_URL={CABIN_SKETCH_URL}
                    setCameraOverride={setCameraOverride}
                />
            ))}

            {/* === CABINET === */}
            
            <mesh
                position={[wallX - 0.26, floorY + 0.5, zOffset - 51]}
            >
                
                <boxGeometry args={[0.5, 1.0, 1.0 * 0.8]} />
                {/* 
                    Materials for BoxGeometry:
                    0: Right (+x) - Wall side
                    1: Left (-x) - Corridor side (FRONT of cabinet)
                    2: Top (+y) - Cabinet top
                    3: Bottom (-y) - Cabinet bottom
                    4: Front (+z) - Cabinet side
                    5: Back (-z) - Cabinet side
                */}
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint} attach="material-0" map={cabinetRestTexture} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint} attach="material-1" map={cabinetFrontTexture} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint} attach="material-2" map={cabinetRestTexture} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint} attach="material-3" map={cabinetRestTexture} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint} attach="material-4" map={cabinetRestTexture} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint} attach="material-5" map={cabinetRestTexture} />
            </mesh>

            
            
            <mesh
                position={[wallX - 0.26, floorY + 1.0 + 0.2, zOffset - 51]}
                rotation={[0, -Math.PI / 2 + 0.2, 0]}
            >
                <planeGeometry args={[0.3, 0.3 / 0.777]} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propLavender}
                    map={standingFrameTexture}
                    transparent={true}
                    alphaTest={0.1}
                    side={THREE.DoubleSide}
                    roughness={0.8}
                />
            </mesh>

            {/* === DRZEWKO W DONICZCE (POTTED TREE) === */}
            {/* Kolo drzwi Contact (Right -62). Ustawiamy na -58, ODWROTNIE (Left). */}
            <mesh
                position={[-wallX + 0.8, floorY + 1.5, zOffset - 58]} // Left side
                rotation={[0, Math.PI / 4, 0]}
            >
                <planeGeometry args={[1.8, 1.8 / 0.602]} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint}
                    map={treeTexture}
                    transparent={true}
                    alphaTest={0.1}
                    side={THREE.DoubleSide}
                    roughness={0.8}
                />
            </mesh>

            {/* === PROPS NEAR LAST TWO DOORS (DREAM GARAGE -66 & LET'S CONNECT -82) === */}
            {/* Potted Tree on Left wall between Hot Wheels shelf (-64) and Let's Connect door (-82) */}
            <mesh
                position={[-wallX + 0.78, floorY + 1.45, zOffset - 71]}
                rotation={[0, Math.PI / 4, 0]}
            >
                <planeGeometry args={[1.7, 1.7 / 0.602]} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint}
                    map={treeTexture}
                    transparent={true}
                    alphaTest={0.1}
                    side={THREE.DoubleSide}
                    roughness={0.8}
                />
            </mesh>

            {/* Side Cabinet + Standing Frame + Flower on Right wall near Let's Connect (-75) */}
            <group position={[wallX - 0.26, floorY, zOffset - 75]}>
                <mesh position={[0, 0.5, 0]}>
                    <boxGeometry args={[0.5, 1.0, 0.8]} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-0" map={cabinetRestTexture} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-1" map={cabinetFrontTexture} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-2" map={cabinetRestTexture} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-3" map={cabinetRestTexture} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-4" map={cabinetRestTexture} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPeach} attach="material-5" map={cabinetRestTexture} />
                </mesh>
                <mesh position={[0, 1.2, -0.14]} rotation={[0, -Math.PI / 2 + 0.25, 0]}>
                    <planeGeometry args={[0.3, 0.3 / 0.777]} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propLavender}
                        map={standingFrameTexture}
                        transparent={true}
                        alphaTest={0.1}
                        side={THREE.DoubleSide}
                        roughness={0.8}
                    />
                </mesh>
                <mesh position={[0, 1.2, 0.16]} rotation={[0, -Math.PI / 4, 0]}>
                    <planeGeometry args={[0.3, 0.3 / 0.758]} />
                    <meshBasicMaterial color={CORRIDOR_PALETTE.propPink}
                        map={flowerTexture}
                        transparent={true}
                        alphaTest={0.1}
                        side={THREE.DoubleSide}
                        roughness={0.8}
                    />
                </mesh>
            </group>

            {/* Potted Tree on Right wall near the end of corridor (-86), opposite Let's Connect */}
            <mesh
                position={[wallX - 0.8, floorY + 1.5, zOffset - 86]}
                rotation={[0, -Math.PI / 4, 0]}
            >
                <planeGeometry args={[1.75, 1.75 / 0.602]} />
                <meshBasicMaterial color={CORRIDOR_PALETTE.propMint}
                    map={treeTexture}
                    transparent={true}
                    alphaTest={0.1}
                    side={THREE.DoubleSide}
                    roughness={0.8}
                />
            </mesh>

            {/* === KRATKI WENTYLACYJNE (VENTILATION GRATES) === */}
            
            {frames.map((frame, i) => {
                const isFrameLeft = frame.side === 'left';
                const grateSide = isFrameLeft ? 'right' : 'left';

                return (
                    <mesh
                        key={`grate-${i}`}
                        position={[
                            grateSide === 'left' ? -wallX + 0.01 : wallX - 0.01,
                            ceilingY - 0.6, // High up, like the first one
                            frame.z // Same Z position as the frame
                        ]}
                        rotation={[0, grateSide === 'left' ? Math.PI / 2 : -Math.PI / 2, 0]}
                    >
                        <planeGeometry args={[0.8, 0.8 / 1.968]} />
                        <meshBasicMaterial color="#e0e0e0"
                            map={grateTexture}
                            transparent={true}
                            alphaTest={0.1}
                            side={THREE.DoubleSide}
                            roughness={0.8}
                        />
                    </mesh>
                );
            })}

        </group >
    );
};

export default CorridorDecorations;
