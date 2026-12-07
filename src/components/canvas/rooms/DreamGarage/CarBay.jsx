import { Component, memo, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges, Text, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getCachedGlbUrl, resolveCarGlbUrl } from './carCatalog';

class ModelErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, retryCount: 0 };
        this.retryTimer = null;
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(err) {
        console.warn('Car model failed to load:', this.props.carName, err);
        if (this.state.retryCount < 2) {
            this.retryTimer = setTimeout(() => {
                if (this.props.url) {
                    useGLTF.clear(this.props.url);
                }
                this.setState((prev) => ({ hasError: false, retryCount: prev.retryCount + 1 }));
            }, 1200);
        }
    }

    componentWillUnmount() {
        if (this.retryTimer) clearTimeout(this.retryTimer);
    }

    render() {
        if (this.state.hasError) {
            return (
                <group
                    onClick={(e) => {
                        e.stopPropagation();
                        if (this.props.url) useGLTF.clear(this.props.url);
                        this.setState({ hasError: false, retryCount: 0 });
                    }}
                >
                    <CarPlaceholder label={`${this.props.carName}\n(Tap to Retry)`} />
                </group>
            );
        }
        return this.props.children;
    }
}

const CarPlaceholder = ({ label = 'Loading...' }) => {
    const meshRef = useRef();
    useFrame((_, delta) => {
        if (meshRef.current) {
            meshRef.current.rotation.y += delta * 0.6;
        }
    });

    return (
        <group position={[0, 0.7, 0]}>
            <mesh ref={meshRef}>
                <boxGeometry args={[3.6, 1.0, 1.7]} />
                <meshBasicMaterial color="#e6e1d7" wireframe transparent opacity={0.45} />
            </mesh>
            <Text
                position={[0, 1.1, 0]}
                font="/fonts/CabinSketch-Regular.ttf"
                fontSize={0.32}
                color="#555047"
                anchorX="center"
                anchorY="middle"
                textAlign="center"
            >
                {label}
            </Text>
        </group>
    );
};

const LoadedCarMesh = memo(({ url, scaleMultiplier = 1, yOffset = 0, rotYOffset = 0, isRunning, isSelected, onInspect }) => {
    const gltf = useGLTF(url);
    const carGroupRef = useRef();

    const { normalizedScene, scaleFactor, alignRotY, offset } = useMemo(() => {
        // Use SkeletonUtils.clone so SkinnedMesh cars (Dodge Charger, G63, Chiron, M2 CS, M4 GT3 EVO) keep intact bone bindings
        const cloned = cloneSkeleton(gltf.scene);

        // Compute per-mesh bounding boxes and filter out tiny far-away stray artifacts (e.g. floating origin markers)
        cloned.updateMatrixWorld(true);
        const meshBoxes = [];
        const tmpSize = new THREE.Vector3();
        cloned.traverse((child) => {
            if (child.isSkinnedMesh && child.skeleton && child.geometry?.attributes?.skinIndex) {
                try {
                    child.skeleton.update();
                    child.computeBoundingBox();
                } catch {
                    // Fallback to geometry bounding box if skeleton bounds fail
                }
            }
            if (child.isMesh) {
                const box = new THREE.Box3().setFromObject(child);
                if (!box.isEmpty()) {
                    box.getSize(tmpSize);
                    meshBoxes.push({ child, box, diag: tmpSize.length() });
                }
            }
        });

        // Anchor the main car body using significant meshes (>= 15% of largest mesh diagonal)
        const maxDiag = meshBoxes.reduce((m, item) => Math.max(m, item.diag), 0);
        const rawBox = new THREE.Box3();
        meshBoxes.forEach(({ box, diag }) => {
            if (diag >= maxDiag * 0.15) {
                rawBox.union(box);
            }
        });
        if (rawBox.isEmpty()) {
            rawBox.setFromObject(cloned);
        }

        // Expand slightly to include normal small car parts (badges, mirrors), hide tiny far-away outliers
        const anchorSize = rawBox.getSize(new THREE.Vector3());
        const margin = Math.max(anchorSize.x, anchorSize.y, anchorSize.z) * 0.15;
        const validZone = rawBox.clone().expandByScalar(margin);

        const validMeshes = [];
        meshBoxes.forEach(({ child, box }) => {
            if (validZone.intersectsBox(box)) {
                rawBox.union(box);
                validMeshes.push(child);
            } else {
                child.visible = false;
            }
        });

        const rawSize = rawBox.getSize(new THREE.Vector3());

        // Align longest horizontal dimension with X axis (platform width) + optional 180-deg flip
        const needs90 = rawSize.z > rawSize.x;
        const rotY = (needs90 ? Math.PI / 2 : 0) + rotYOffset;

        const length = Math.max(rawSize.x, rawSize.z) || 1;
        const height = rawSize.y || 1;

        // Fit neatly inside 5.6 x 2.35 x 3.2 (with optional per-car scaleMultiplier)
        const scaleByLength = 5.4 / length;
        const scaleByHeight = 2.35 / height;
        const scale = Math.min(scaleByLength, scaleByHeight) * scaleMultiplier;

        // Recompute center & minY after rotation & scaling using a temp wrapper
        const tempWrapper = new THREE.Group();
        cloned.rotation.y = rotY;
        cloned.scale.setScalar(scale);
        tempWrapper.add(cloned);
        tempWrapper.updateMatrixWorld(true);

        const finalBox = new THREE.Box3();
        validMeshes.forEach((child) => {
            child.castShadow = false;
            child.receiveShadow = false;
            if (child.material) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach((mat) => {
                    if (mat && 'envMapIntensity' in mat) {
                        mat.envMapIntensity = 0.75;
                        mat.needsUpdate = true;
                    }
                });
            }
            finalBox.expandByObject(child);
        });
        if (finalBox.isEmpty()) {
            finalBox.setFromObject(tempWrapper);
        }
        const finalCenter = finalBox.getCenter(new THREE.Vector3());

        return {
            normalizedScene: cloned,
            scaleFactor: scale,
            alignRotY: rotY,
            offset: new THREE.Vector3(-finalCenter.x, -finalBox.min.y + 0.02 + yOffset, -finalCenter.z),
        };
    }, [gltf, scaleMultiplier, yOffset, rotYOffset]);

    // Keep shared GLTF geometries/materials intact in useGLTF cache for instant wing switching
    useFrame((state) => {
        if (!carGroupRef.current) return;
        const t = state.clock.elapsedTime;
        if (isRunning) {
            carGroupRef.current.position.y = Math.sin(t * 58) * 0.006;
            carGroupRef.current.rotation.z = Math.sin(t * 43) * 0.0025;
        } else {
            carGroupRef.current.position.y = 0;
            carGroupRef.current.rotation.z = 0;
        }
        if (isSelected) {
            carGroupRef.current.rotation.y = Math.sin(t * 0.35) * 0.06;
        } else {
            carGroupRef.current.rotation.y = 0;
        }
    });

    return (
        <group
            ref={carGroupRef}
            onClick={(e) => {
                e.stopPropagation();
                onInspect?.();
            }}
            onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
                document.body.style.cursor = 'auto';
            }}
        >
            <group position={[offset.x, offset.y, offset.z]}>
                <primitive object={normalizedScene} rotation={[0, alignRotY, 0]} scale={scaleFactor} />
            </group>
        </group>
    );
});

LoadedCarMesh.displayName = 'LoadedCarMesh';

const AsyncCarLoader = memo(({ car, bayIndex = 0, isRunning, isSelected, onInspect }) => {
    const [glbUrl, setGlbUrl] = useState(() => getCachedGlbUrl(car.glbFile));

    useEffect(() => {
        if (glbUrl) return;
        let cancelled = false;
        // Stagger each bay individually (front rows first) so live CDN & GLB decoding stay smooth
        const rowDelay = (bayIndex % 4) * 320;
        const sideOffset = bayIndex >= 4 ? 160 : 0;
        const delayMs = rowDelay + sideOffset;
        const timer = setTimeout(() => {
            resolveCarGlbUrl(car.glbFile).then((url) => {
                if (!cancelled && url) {
                    useGLTF.preload(url);
                    setGlbUrl(url);
                }
            });
        }, delayMs);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [car.glbFile, bayIndex, glbUrl]);

    if (!glbUrl) {
        return <CarPlaceholder label={`Loading ${car.name}...`} />;
    }

    return (
        <ModelErrorBoundary carName={car.name} url={glbUrl}>
            <Suspense fallback={<CarPlaceholder label={`Loading ${car.name}...`} />}>
                <LoadedCarMesh
                    url={glbUrl}
                    scaleMultiplier={car.scaleMultiplier || 1}
                    yOffset={car.yOffset || 0}
                    rotYOffset={car.rotYOffset || 0}
                    isRunning={isRunning}
                    isSelected={isSelected}
                    onInspect={onInspect}
                />
            </Suspense>
        </ModelErrorBoundary>
    );
});

AsyncCarLoader.displayName = 'AsyncCarLoader';

const StartEnginePedestal = ({ position, rotY, isRunning, onToggleEngine }) => {
    const [hovered, setHovered] = useState(false);

    return (
        <group
            position={position}
            rotation={[0, rotY, 0]}
            onClick={(e) => {
                e.stopPropagation();
                onToggleEngine?.();
            }}
            onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(true);
                document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
                setHovered(false);
                document.body.style.cursor = 'auto';
            }}
        >
            {/* Base cylinder */}
            <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.42, 0.48, 0.72, 24]} />
                <meshStandardMaterial color="#8d9bab" roughness={0.55} metalness={0.35} />
                <Edges threshold={20} color="#2f3338" />
            </mesh>

            {/* Angled top face */}
            <group position={[0, 0.72, 0]} rotation={[0.45, 0, 0]}>
                {/* Glowing ring */}
                <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[0.31, 0.38, 24]} />
                    <meshStandardMaterial
                        color={isRunning ? '#ff4d3d' : hovered ? '#4b7bec' : '#3b5f8a'}
                        emissive={isRunning ? '#ff3b28' : hovered ? '#4b7bec' : '#000000'}
                        emissiveIntensity={isRunning ? 1.6 : hovered ? 0.7 : 0}
                    />
                </mesh>

                {/* Push button */}
                <mesh position={[0, isRunning ? 0.01 : 0.04, 0]}>
                    <cylinderGeometry args={[0.3, 0.31, 0.06, 24]} />
                    <meshStandardMaterial
                        color={isRunning ? '#e04132' : hovered ? '#d9483b' : '#c44536'}
                        roughness={0.45}
                    />
                    <Edges threshold={20} color="#262420" />
                </mesh>

                <Text
                    position={[0, isRunning ? 0.045 : 0.075, 0]}
                    rotation={[-Math.PI / 2, 0, 0]}
                    font="/fonts/CabinSketch-Bold.ttf"
                    fontSize={0.11}
                    color="#faf8f3"
                    anchorX="center"
                    anchorY="middle"
                    textAlign="center"
                    lineHeight={1.15}
                >
                    {isRunning ? 'STOP\nENGINE' : 'START\nENGINE'}
                </Text>
            </group>
        </group>
    );
};

const CarBay = memo(({
    bay,
    car,
    floorY,
    isWarmup,
    isRunning,
    isSelected,
    onToggleEngine,
    onInspect,
}) => {
    const isLeft = bay.side === 'left';
    const faceAisleRotY = isLeft ? Math.PI * 0.14 : -Math.PI * 0.14;
    const pedestalRotY = isLeft ? Math.PI * 0.35 : -Math.PI * 0.35;

    return (
        <group>
            {/* Display Platform Pad */}
            <group position={[bay.x, floorY, bay.z]} rotation={[0, faceAisleRotY, 0]}>
                {/* Outer floor border frame */}
                <mesh position={[0, 0.04, 0]} receiveShadow>
                    <boxGeometry args={[8.0, 0.08, 4.9]} />
                    <meshStandardMaterial color={isSelected ? '#c44536' : '#3b5f8a'} roughness={0.85} />
                    <Edges threshold={15} color="#262420" />
                </mesh>

                {/* Inner raised pad */}
                <mesh position={[0, 0.2, 0]} receiveShadow>
                    <boxGeometry args={[7.2, 0.28, 4.2]} />
                    <meshStandardMaterial
                        color={isSelected ? '#474e59' : '#3a404a'}
                        roughness={0.75}
                        metalness={0.15}
                    />
                    <Edges threshold={15} color="#262420" />
                </mesh>

                {/* Nameplate facing center aisle */}
                <Text
                    position={[isLeft ? 3.62 : -3.62, 0.21, 0]}
                    rotation={[0, isLeft ? Math.PI / 2 : -Math.PI / 2, 0]}
                    font="/fonts/CabinSketch-Bold.ttf"
                    fontSize={0.22}
                    color="#faf8f3"
                    anchorX="center"
                    anchorY="middle"
                    maxWidth={3.8}
                >
                    {car ? `${car.name} (${car.year})` : 'Empty Bay'}
                </Text>

                {/* Car Model */}
                {!isWarmup && car && (
                    <group position={[0, 0.34, 0]} rotation={[0, isLeft ? 0 : Math.PI, 0]}>
                        <AsyncCarLoader
                            car={car}
                            bayIndex={bay.id}
                            isRunning={isRunning}
                            isSelected={isSelected}
                            onInspect={() => onInspect?.(bay, car)}
                        />
                    </group>
                )}
            </group>

            {/* Interactive START ENGINE Pedestal */}
            {car && (
                <StartEnginePedestal
                    position={[bay.pedestalX, floorY, bay.pedestalZ]}
                    rotY={pedestalRotY}
                    isRunning={isRunning}
                    onToggleEngine={() => onToggleEngine?.(car)}
                />
            )}
        </group>
    );
});

CarBay.displayName = 'CarBay';

export default CarBay;
