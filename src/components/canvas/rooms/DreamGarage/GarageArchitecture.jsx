import { memo, useMemo } from 'react';
import { Edges, Text } from '@react-three/drei';
import * as THREE from 'three';
import { GARAGE_DIMS } from './carCatalog';

const INK_COLOR = '#3a3732';

const SketchBox = ({ args, position, rotation, color = '#e8e3d9', edgeColor = INK_COLOR, emissive, emissiveIntensity = 0 }) => (
    <mesh position={position} rotation={rotation} receiveShadow>
        <boxGeometry args={args} />
        <meshStandardMaterial
            color={color}
            roughness={0.92}
            metalness={0.05}
            emissive={emissive || '#000000'}
            emissiveIntensity={emissiveIntensity}
        />
        <Edges threshold={15} color={edgeColor} />
    </mesh>
);

const SideColumn = ({ x, z, floorY, height }) => (
    <group position={[x, floorY + height / 2, z]}>
        {/* Main vertical beam */}
        <SketchBox args={[0.55, height, 0.7]} position={[0, 0, 0]} color="#8d9bab" />
        {/* Inner flange */}
        <SketchBox args={[0.25, height, 0.9]} position={[x < 0 ? 0.22 : -0.22, 0, 0]} color="#6c7a89" />
    </group>
);

const RollUpDoor = ({ side, z, floorY }) => {
    const isLeft = side === 'left';
    const wallX = isLeft ? -GARAGE_DIMS.width / 2 + 0.15 : GARAGE_DIMS.width / 2 - 0.15;
    const inward = isLeft ? 1 : -1;
    const slats = 11;

    return (
        <group position={[wallX, floorY, z]} rotation={[0, isLeft ? Math.PI / 2 : -Math.PI / 2, 0]}>
            {/* Outer door frame */}
            <SketchBox args={[6.4, 7.6, 0.35]} position={[0, 3.8, 0]} color="#4d5a68" />
            {/* Recessed door opening */}
            <SketchBox args={[5.4, 6.9, 0.15]} position={[0, 3.45, 0.14]} color="#7f8e9e" />
            {/* Horizontal roll-up slats */}
            {Array.from({ length: slats }).map((_, i) => (
                <SketchBox
                    key={i}
                    args={[5.2, 0.48, 0.08]}
                    position={[0, 0.45 + i * 0.58, 0.22]}
                    color={i % 2 === 0 ? '#b7c3cf' : '#a9b6c4'}
                    edgeColor="#475361"
                />
            ))}
            {/* Overhead light bar */}
            <SketchBox
                args={[4.2, 0.22, 0.25]}
                position={[0, 7.25, 0.28]}
                color="#ffffff"
                emissive="#fff2cf"
                emissiveIntensity={0.8}
            />
            {/* Wall control box with red indicator */}
            <SketchBox
                args={[0.45, 0.7, 0.2]}
                position={[inward * 3.55, 2.2, 0.22]}
                color="#c44536"
            />
        </group>
    );
};

const WorkbenchAlcove = ({ side, z, floorY, hasToolChest = false }) => {
    const isLeft = side === 'left';
    const wallX = isLeft ? -GARAGE_DIMS.width / 2 + 0.15 : GARAGE_DIMS.width / 2 - 0.15;

    return (
        <group position={[wallX, floorY, z]} rotation={[0, isLeft ? Math.PI / 2 : -Math.PI / 2, 0]}>
            {/* Alcove surround */}
            <SketchBox args={[7.2, 6.2, 0.3]} position={[0, 3.1, 0]} color="#d6d9de" />
            {/* Brushed steel countertop */}
            <SketchBox args={[6.4, 0.18, 1.3]} position={[0, 1.65, 0.55]} color="#b4bcc4" />
            {/* Lower cabinets in cobalt blue */}
            <SketchBox args={[6.2, 1.55, 1.15]} position={[0, 0.78, 0.5]} color="#3b5f8a" />
            {/* Drawer dividers */}
            {[-2.0, 0, 2.0].map((dx, idx) => (
                <SketchBox key={idx} args={[1.8, 1.3, 0.06]} position={[dx, 0.8, 1.1]} color="#4c729e" />
            ))}
            {/* Upper cabinets */}
            <SketchBox args={[6.2, 1.1, 0.85]} position={[0, 4.75, 0.35]} color="#3b5f8a" />
            {/* Pegboard / backsplash */}
            <SketchBox args={[6.0, 2.1, 0.08]} position={[0, 2.9, 0.18]} color="#ece7dd" edgeColor="#6e685d" />

            {/* Classic crimson rolling tool chest beside workbench on right side */}
            {hasToolChest && (
                <group position={[4.5, 0, 0.65]}>
                    <SketchBox args={[1.9, 1.85, 1.1]} position={[0, 0.98, 0]} color="#b83b2d" />
                    {[0.35, 0.75, 1.15, 1.55].map((dy, i) => (
                        <SketchBox key={i} args={[1.65, 0.3, 0.06]} position={[0, dy, 0.56]} color="#d44d3e" />
                    ))}
                </group>
            )}
        </group>
    );
};

const CeilingStructure = ({ floorY, height, depth, isWarmup }) => {
    const ceilingY = floorY + height;
    const beamY = ceilingY - 0.9;
    const crossZPositions = [-5, -12, -19, -26, -33];
    const lampZPositions = [-8, -16, -24, -32];

    return (
        <group>
            {/* Longitudinal left & right steel truss girders */}
            {[-7.2, 7.2].map((bx, idx) => (
                <group key={idx} position={[bx, beamY, -depth / 2]}>
                    <SketchBox args={[0.9, 0.85, depth - 2]} position={[0, 0, 0]} color="#7e8d9c" />
                    {/* Fluorescent light tubes under the girders */}
                    {[-7.5, -15.5, -23.5, -31.5].map((lz, lIdx) => (
                        <mesh key={lIdx} position={[0, -0.52, lz + depth / 2]}>
                            <boxGeometry args={[0.28, 0.12, 4.8]} />
                            <meshStandardMaterial
                                color="#ffffff"
                                emissive="#eef6ff"
                                emissiveIntensity={isWarmup ? 0.2 : 1.25}
                            />
                        </mesh>
                    ))}
                </group>
            ))}

            {/* Horizontal cross-trusses */}
            {crossZPositions.map((cz, idx) => (
                <group key={idx} position={[0, beamY + 0.15, cz]}>
                    <SketchBox args={[36, 0.55, 0.55]} position={[0, 0, 0]} color="#94a2b0" />
                </group>
            ))}

            {/* Center cable tray / conduit */}
            <SketchBox args={[0.9, 0.18, depth - 2]} position={[0, ceilingY - 0.35, -depth / 2]} color="#6f7d8c" />

            {/* Hanging industrial pendant dome lamps down center */}
            {lampZPositions.map((lz, idx) => (
                <group key={idx} position={[0, ceilingY - 1.35, lz]}>
                    {/* Stem */}
                    <mesh position={[0, 0.55, 0]}>
                        <cylinderGeometry args={[0.04, 0.04, 1.0, 8]} />
                        <meshStandardMaterial color="#3b4048" />
                    </mesh>
                    {/* Dome shade */}
                    <mesh position={[0, 0, 0]}>
                        <coneGeometry args={[0.62, 0.45, 16, 1, true]} />
                        <meshStandardMaterial color="#c44536" side={THREE.DoubleSide} />
                        <Edges threshold={20} color={INK_COLOR} />
                    </mesh>
                    {/* Warm glowing bulb */}
                    <mesh position={[0, -0.1, 0]}>
                        <sphereGeometry args={[0.16, 12, 12]} />
                        <meshStandardMaterial
                            color="#fff7e0"
                            emissive="#ffd27d"
                            emissiveIntensity={isWarmup ? 0.2 : 1.7}
                        />
                    </mesh>
                </group>
            ))}
        </group>
    );
};

const createSketchCanvasTexture = (drawFn, width = 512, height = 512) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Warm sketch-paper background
    ctx.fillStyle = '#f5f1e8';
    ctx.fillRect(0, 0, width, height);

    // Subtle paper grain lines
    ctx.strokeStyle = 'rgba(58, 55, 50, 0.05)';
    ctx.lineWidth = 1;
    for (let y = 16; y < height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }

    drawFn(ctx, width, height);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
};

const WallPhotoCanvas = ({ position, rotation = [0, Math.PI, 0], width, height, texture, frameColor = '#d6cebf' }) => (
    <group position={position} rotation={rotation}>
        {/* Outer wooden sketch frame */}
        <SketchBox args={[width + 0.16, height + 0.16, 0.07]} position={[0, 0, 0]} color={frameColor} />
        {/* Inner off-white mat */}
        <SketchBox args={[width + 0.06, height + 0.06, 0.08]} position={[0, 0, 0.005]} color="#f7f4ec" edgeColor="#7c756a" />
        {/* Artwork plane */}
        <mesh position={[0, 0, 0.048]}>
            <planeGeometry args={[width, height]} />
            <meshBasicMaterial map={texture} />
        </mesh>
    </group>
);

const FrontWallCanvases = memo(() => {
    const { trackTex, rpmTex, specTex } = useMemo(() => {
        // 1. Nürburgring / Track circuit sketch canvas
        const track = createSketchCanvasTexture((ctx, w, h) => {
            ctx.strokeStyle = '#3a3732';
            ctx.fillStyle = '#3a3732';
            ctx.lineWidth = 3;
            ctx.strokeRect(24, 24, w - 48, h - 48);

            ctx.font = 'bold 34px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('NÜRBURGRING', w / 2, 74);
            ctx.font = '18px monospace';
            ctx.fillStyle = '#6d665c';
            ctx.fillText('NORDSCHLEIFE • 20.8 KM', w / 2, 102);

            // Sketch circuit loop
            ctx.strokeStyle = '#c44536';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(110, 260);
            ctx.bezierCurveTo(90, 170, 170, 130, 250, 150);
            ctx.bezierCurveTo(320, 170, 390, 120, 445, 175);
            ctx.bezierCurveTo(485, 220, 440, 290, 360, 285);
            ctx.bezierCurveTo(300, 280, 265, 340, 185, 330);
            ctx.bezierCurveTo(130, 325, 120, 295, 110, 260);
            ctx.stroke();

            ctx.fillStyle = '#3a3732';
            ctx.font = 'bold 20px monospace';
            ctx.fillText('TEST TRACK • SECTOR 01-03', w / 2, h - 46);
        }, 560, 400);

        // 2. Redline Tachometer sketch canvas
        const rpm = createSketchCanvasTexture((ctx, w, h) => {
            ctx.strokeStyle = '#3a3732';
            ctx.lineWidth = 3;
            ctx.strokeRect(20, 20, w - 40, h - 40);

            const cx = w / 2;
            const cy = h / 2 - 10;
            const r = 135;

            ctx.beginPath();
            ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25);
            ctx.lineWidth = 6;
            ctx.stroke();

            // Redline arc
            ctx.beginPath();
            ctx.arc(cx, cy, r - 12, Math.PI * 1.9, Math.PI * 2.25);
            ctx.strokeStyle = '#c44536';
            ctx.lineWidth = 10;
            ctx.stroke();

            // Ticks
            ctx.strokeStyle = '#3a3732';
            for (let i = 0; i <= 10; i++) {
                const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
                ctx.lineWidth = i >= 8 ? 4 : 2.5;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22));
                ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
                ctx.stroke();
            }

            // Needle
            ctx.strokeStyle = '#c44536';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(Math.PI * 2.08) * (r - 28), cy + Math.sin(Math.PI * 2.08) * (r - 28));
            ctx.stroke();

            ctx.fillStyle = '#3a3732';
            ctx.beginPath();
            ctx.arc(cx, cy, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = 'bold 30px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('9,500 RPM', cx, h - 78);
            ctx.font = '18px monospace';
            ctx.fillStyle = '#6d665c';
            ctx.fillText('COLD START READY', cx, h - 46);
        }, 440, 520);

        // 3. Paddock / Garage Spec Plaque
        const spec = createSketchCanvasTexture((ctx, w, h) => {
            ctx.strokeStyle = '#3a3732';
            ctx.lineWidth = 3;
            ctx.strokeRect(18, 18, w - 36, h - 36);

            ctx.fillStyle = '#3b5f8a';
            ctx.fillRect(36, 36, w - 72, 10);

            ctx.fillStyle = '#3a3732';
            ctx.font = 'bold 34px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('DREAM GARAGE', w / 2, 98);

            ctx.font = '20px monospace';
            ctx.fillStyle = '#5a534a';
            ctx.fillText('23 MACHINES  •  3 WINGS  •  V8 / V12 / W16', w / 2, 142);

            ctx.fillStyle = '#c44536';
            ctx.fillRect(36, h - 46, w - 72, 8);
        }, 640, 220);

        return { trackTex: track, rpmTex: rpm, specTex: spec };
    }, []);

    return (
        <group>
            {/* Redline Tachometer sketch canvas — left of the gate */}
            <WallPhotoCanvas
                position={[-2.9, 0.75, -0.22]}
                width={1.9}
                height={2.25}
                texture={rpmTex}
            />

            {/* Nürburgring Track sketch canvas — to the right of the gate */}
            <WallPhotoCanvas
                position={[2.9, 1.15, -0.22]}
                width={2.4}
                height={1.72}
                texture={trackTex}
            />

            {/* Garage Spec Plaque — below track map on the right */}
            <WallPhotoCanvas
                position={[2.9, -0.25, -0.22]}
                width={2.4}
                height={0.82}
                texture={specTex}
            />

            {/* Garage Spec / Welcome Plaque above the gate */}
            <WallPhotoCanvas
                position={[0, 1.95, -0.22]}
                width={2.2}
                height={0.76}
                texture={specTex}
            />
        </group>
    );
});

const GarageArchitecture = memo(({ isWarmup, activeWingLabel, closeFrontDoor = false }) => {
    const { width, height, depth, floorY } = GARAGE_DIMS;
    const roomCenterY = floorY + height / 2;
    const roomCenterZ = -depth / 2;

    const { geometries, materials } = useMemo(() => {
        const geos = {
            floorCeiling: new THREE.PlaneGeometry(width, depth),
            sideWall: new THREE.PlaneGeometry(depth, height),
            backWall: new THREE.PlaneGeometry(width, height),
            aisleLine: new THREE.PlaneGeometry(0.14, depth - 2),
            centerLine: new THREE.PlaneGeometry(0.05, depth - 2),
            bannerStripe: new THREE.PlaneGeometry(24, 0.24),
        };

        const mats = {
            floor: new THREE.MeshStandardMaterial({ color: '#e6e1d7', roughness: 0.92, metalness: 0.04, side: THREE.DoubleSide }),
            ceiling: new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.95, side: THREE.DoubleSide }),
            wall: new THREE.MeshStandardMaterial({ color: '#efebe1', roughness: 0.95, side: THREE.DoubleSide }),
            backWall: new THREE.MeshStandardMaterial({ color: '#f4f0e6', roughness: 0.95, side: THREE.DoubleSide }),
            aisleRed: new THREE.MeshBasicMaterial({ color: '#c44536', side: THREE.DoubleSide }),
            aisleBlue: new THREE.MeshBasicMaterial({ color: '#3b5f8a', side: THREE.DoubleSide }),
            centerInk: new THREE.MeshBasicMaterial({ color: '#a8a296', side: THREE.DoubleSide }),
        };

        return { geometries: geos, materials: mats };
    }, [width, height, depth]);

    const columnZs = [-11, -19, -27, -35];

    return (
        <group>
            {/* Floor */}
            <mesh
                position={[0, floorY, roomCenterZ]}
                rotation={[-Math.PI / 2, 0, 0]}
                geometry={geometries.floorCeiling}
                material={materials.floor}
                receiveShadow
            />

            {/* Subtle sketch grid */}
            <gridHelper
                args={[depth - 8, 24, '#cfc9bd', '#ded9ce']}
                position={[0, floorY + 0.005, -depth / 2 - 4]}
            />

            {/* Center aisle racing-stripe guide lines */}
            <group position={[0, floorY + 0.01, roomCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
                <mesh position={[-3.85, 0, 0]} geometry={geometries.aisleLine} material={materials.aisleRed} />
                <mesh position={[-3.65, 0, 0]} geometry={geometries.aisleLine} material={materials.aisleBlue} />
                <mesh position={[3.85, 0, 0]} geometry={geometries.aisleLine} material={materials.aisleRed} />
                <mesh position={[3.65, 0, 0]} geometry={geometries.aisleLine} material={materials.aisleBlue} />
                <mesh position={[0, 0, 0]} geometry={geometries.centerLine} material={materials.centerInk} />
            </group>

            {/* Ceiling */}
            <mesh
                position={[0, floorY + height, roomCenterZ]}
                rotation={[-Math.PI / 2, 0, 0]}
                geometry={geometries.floorCeiling}
                material={materials.ceiling}
            />

            {/* Back wall */}
            <mesh
                position={[0, roomCenterY, -depth]}
                geometry={geometries.backWall}
                material={materials.backWall}
            />

            {/* Front wall (rectangular) with central doorway */}
            <group position={[0, 0, -0.05]}>
                {/* Left of doorway */}
                <SketchBox
                    args={[width / 2 - 1.2, height, 0.3]}
                    position={[-(width / 2 + 1.2) / 2, roomCenterY, 0]}
                    color="#efebe1"
                />
                {/* Right of doorway */}
                <SketchBox
                    args={[width / 2 - 1.2, height, 0.3]}
                    position={[(width / 2 + 1.2) / 2, roomCenterY, 0]}
                    color="#efebe1"
                />
                {/* Header above doorway */}
                <SketchBox
                    args={[2.4, height - 2.7, 0.3]}
                    position={[0, floorY + 2.7 + (height - 2.7) / 2, 0]}
                    color="#efebe1"
                />
                {/* Closed entry door panel once inside so corridor is 100% hidden */}
                {closeFrontDoor && (
                    <group position={[0, floorY + 1.35, -0.05]}>
                        <SketchBox args={[2.4, 2.7, 0.16]} position={[0, 0, 0]} color="#7f8e9e" />
                        <SketchBox args={[2.0, 0.15, 0.19]} position={[0, 0.6, 0]} color="#c44536" />
                        <SketchBox args={[2.0, 0.15, 0.19]} position={[0, -0.6, 0]} color="#3b5f8a" />
                    </group>
                )}
            </group>

            {/* Hanging photo canvases on the inner side of the front wall (Hot Wheels display + automotive sketches) */}
            <FrontWallCanvases />

            {/* Left & Right walls */}
            <mesh
                position={[-width / 2, roomCenterY, roomCenterZ]}
                rotation={[0, Math.PI / 2, 0]}
                geometry={geometries.sideWall}
                material={materials.wall}
            />
            <mesh
                position={[width / 2, roomCenterY, roomCenterZ]}
                rotation={[0, -Math.PI / 2, 0]}
                geometry={geometries.sideWall}
                material={materials.wall}
            />

            {/* Structural Side Columns */}
            {columnZs.map((cz, i) => (
                <group key={i}>
                    <SideColumn x={-width / 2 + 0.3} z={cz} floorY={floorY} height={height} />
                    <SideColumn x={width / 2 - 0.3} z={cz} floorY={floorY} height={height} />
                </group>
            ))}

            {/* Roll-up garage doors on both sides */}
            <RollUpDoor side="left" z={-24} floorY={floorY} />
            <RollUpDoor side="right" z={-24} floorY={floorY} />

            {/* Workbench alcoves on both sides */}
            <WorkbenchAlcove side="left" z={-13.5} floorY={floorY} />
            <WorkbenchAlcove side="right" z={-13.5} floorY={floorY} hasToolChest />

            {/* Ceiling Trusses, Lights, and Pendant Lamps */}
            <CeilingStructure floorY={floorY} height={height} depth={depth} isWarmup={isWarmup} />

            {/* Back Wall Title, Racing Stripes & Subtitle */}
            <mesh position={[0, 6.2, -depth + 0.2]} geometry={geometries.bannerStripe} material={materials.aisleRed} />
            <mesh position={[0, 5.9, -depth + 0.2]} geometry={geometries.bannerStripe} material={materials.aisleBlue} />
            <Text
                position={[0, 4.4, -depth + 0.25]}
                font="/fonts/CabinSketch-Bold.ttf"
                fontSize={3.1}
                color="#262420"
                anchorX="center"
                anchorY="middle"
                maxWidth={width * 0.8}
                textAlign="center"
            >
                DREAM GARAGE
            </Text>

            <Text
                position={[0, 1.9, -depth + 0.25]}
                font="/fonts/CabinSketch-Regular.ttf"
                fontSize={0.85}
                color="#555047"
                anchorX="center"
                anchorY="middle"
                maxWidth={width * 0.75}
                textAlign="center"
            >
                {activeWingLabel || 'Dream machines & automotive collection — 23 builds'}
            </Text>
        </group>
    );
});

GarageArchitecture.displayName = 'GarageArchitecture';

export default GarageArchitecture;
