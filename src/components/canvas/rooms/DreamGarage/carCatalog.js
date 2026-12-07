import { useGLTF } from '@react-three/drei';

// Lazy Vite asset maps for all 23 .glb car models and their .mp3 engine sounds.
// Non-eager glob ensures models and audio are only fetched when needed.
const glbLoaders = import.meta.glob('../../models/*.glb', {
    query: '?url',
    import: 'default',
});

const audioLoaders = import.meta.glob('../../models/cars_engine_sound/*.mp3', {
    query: '?url',
    import: 'default',
});

const findLoaderBySubstring = (loadersMap, needle) => {
    const entry = Object.entries(loadersMap).find(([path]) => path.includes(needle));
    return entry ? entry[1] : null;
};

export const GARAGE_DIMS = {
    width: 38,
    height: 15,
    depth: 40,
    floorY: -1.25,
};

export const BAY_POSITIONS = [
    // Left row (front to back)
    { id: 0, side: 'left', x: -8.8, z: -11.0, rotY: Math.PI * 0.22, pedestalX: -4.5, pedestalZ: -8.7 },
    { id: 1, side: 'left', x: -8.8, z: -18.0, rotY: Math.PI * 0.22, pedestalX: -4.5, pedestalZ: -15.7 },
    { id: 2, side: 'left', x: -8.8, z: -25.0, rotY: Math.PI * 0.22, pedestalX: -4.5, pedestalZ: -22.7 },
    { id: 3, side: 'left', x: -8.8, z: -32.0, rotY: Math.PI * 0.22, pedestalX: -4.5, pedestalZ: -29.7 },
    // Right row (front to back)
    { id: 4, side: 'right', x: 8.8, z: -11.0, rotY: -Math.PI * 0.22, pedestalX: 4.5, pedestalZ: -8.7 },
    { id: 5, side: 'right', x: 8.8, z: -18.0, rotY: -Math.PI * 0.22, pedestalX: 4.5, pedestalZ: -15.7 },
    { id: 6, side: 'right', x: 8.8, z: -25.0, rotY: -Math.PI * 0.22, pedestalX: 4.5, pedestalZ: -22.7 },
    { id: 7, side: 'right', x: 8.8, z: -32.0, rotY: -Math.PI * 0.22, pedestalX: 4.5, pedestalZ: -29.7 },
];

export const CAR_LINEUPS = [
    { id: 'bmw-collection', label: 'Wing I — BMW Collection', shortLabel: 'Wing I' },
    { id: 'hyper-track', label: 'Wing II — Hyper & Track', shortLabel: 'Wing II' },
    { id: 'legends-suvs', label: 'Wing III — Legends & SUVs', shortLabel: 'Wing III' },
];

export const CAR_CATALOG = [
    // === WING I: All Street & M BMWs (8 cars) ===
    {
        id: 'bmw-m5-e39',
        name: 'BMW M5 E39',
        year: 'Classic',
        category: 'Analog Legend',
        engine: '4.9L Naturally Aspirated V8 · 394 HP',
        glbFile: 'bmw_m5_e39.glb',
        soundKey: 'JuNbipY_Fvs',
        lineup: 0,
    },
    {
        id: 'bmw-m2-cs',
        name: 'BMW M2 CS',
        year: '2026',
        category: 'Compact Coupe',
        engine: '3.0L Twin-Turbo I6 · 523 HP',
        glbFile: '2026_bmw_m2_cs.glb',
        soundKey: 'CW2iqjNPNtc',
        lineup: 0,
    },
    {
        id: 'bmw-xm',
        name: 'BMW XM',
        year: '2023',
        category: 'M Hybrid SUV',
        engine: '4.4L Twin-Turbo V8 Hybrid · 644 HP',
        glbFile: '2023_bmw_xm.glb',
        soundKey: '--LH2lIBtsM',
        lineup: 0,
    },
    {
        id: 'bmw-m5-cs',
        name: 'BMW M5 CS',
        year: '2022',
        category: 'Super Sedan',
        engine: '4.4L Twin-Turbo V8 · 627 HP',
        glbFile: '2022_bmw_m5_cs.glb',
        soundKey: 'WskjBrqkqf8',
        lineup: 0,
    },
    {
        id: 'bmw-x3-m40i',
        name: 'BMW X3 M40i',
        year: 'Custom',
        category: 'Performance SUV',
        engine: '3.0L Turbo I6 · 465 HP Decat',
        glbFile: 'bmw_x3_m40i.glb',
        soundKey: 'K7frxjip_tU',
        lineup: 0,
    },
    {
        id: 'bmw-x6m-competition',
        name: 'BMW X6 M Competition',
        year: 'Assetto',
        category: 'Coupe SUV',
        engine: '4.4L Twin-Turbo V8 · 617 HP',
        glbFile: 'bmw_x6m_competition_assetto__www.vecarz.com.glb',
        soundKey: '6lDIuj8aQSE',
        lineup: 0,
    },
    {
        id: 'bmw-m4-red-eyes',
        name: 'BMW M4 G82 Custom',
        year: 'Red Eyes',
        category: 'Street Build',
        engine: '3.0L Twin-Turbo I6 · Straight Pipe',
        glbFile: 'bmw_m4_red_eyes.glb',
        soundKey: 'LNrSro0-u4o',
        lineup: 0,
    },
    {
        id: 'bmw-m4-csl',
        name: 'BMW M4 CSL',
        year: '2023',
        category: 'Lightweight Special',
        engine: '3.0L Twin-Turbo I6 · 543 HP',
        glbFile: 'bmw_m4csl.glb',
        soundKey: 'Wi1zjok-2lk',
        lineup: 0,
    },

    // === WING II: Hypercars, Track & BMW M4 GT3 EVO (8 cars) ===
    {
        id: 'bmw-m4-gt3-evo',
        name: 'BMW M4 GT3 EVO',
        year: '2025',
        category: 'GT3 Racecar',
        engine: '3.0L Twin-Turbo I6 P58 · 590 HP',
        glbFile: '2025_bmw_m4_gt3_evo_g82.glb',
        soundKey: 'MxuKgndGCck',
        lineup: 1,
    },
    {
        id: 'koenigsegg-jesko',
        name: 'Koenigsegg Jesko',
        year: '2020',
        category: 'Hypercar',
        engine: '5.0L Twin-Turbo V8 · 1,600 HP',
        glbFile: '2020_koenigsegg_jesko.glb',
        soundKey: 'eIRuZtmibYQ',
        lineup: 1,
    },
    {
        id: 'koenigsegg-gemera',
        name: 'Koenigsegg Gemera',
        year: '2021',
        category: 'Mega-GT',
        engine: '5.0L V8 + E-Motors · 2,300 HP',
        glbFile: '2021_koenigsegg_gemera.glb',
        soundKey: 'qdZfz2EOURk',
        lineup: 1,
    },
    {
        id: 'lamborghini-aventador',
        name: 'Lamborghini Aventador',
        year: 'SV',
        category: 'V12 Supercar',
        engine: '6.5L Naturally Aspirated V12 · 740 HP',
        glbFile: 'lamborghini_aventador.glb',
        soundKey: 'SKkvlYi6JC0',
        lineup: 1,
    },
    {
        id: 'porsche-911-gt3-rs',
        name: 'Porsche 911 GT3 RS',
        year: '2023',
        category: 'Track Weapon',
        engine: '4.0L Naturally Aspirated Flat-6 · 518 HP',
        glbFile: '2023_porsche_911_gt3_rs.glb',
        soundKey: 'bNltm3cGupc',
        lineup: 1,
    },
    {
        id: 'nissan-r34-gtr',
        name: "Nissan Skyline R34 GT-R",
        year: 'F&F',
        category: 'JDM Icon',
        engine: '2.6L Twin-Turbo RB26DETT · Nismo Spec',
        glbFile: 'nissan_r34_brians_fast_furious__www.vecarz.com.glb',
        soundKey: '-mEZE5xP3UU',
        lineup: 1,
    },
    {
        id: 'bugatti-chiron-mansory',
        name: 'Bugatti Chiron Mansory',
        year: 'Custom',
        category: 'Hypercar',
        engine: '8.0L Quad-Turbo W16 · 1,500 HP',
        glbFile: 'bugatti_chiron_mansory.glb',
        soundKey: 'msAHC5hOOlM',
        lineup: 1,
        rotYOffset: Math.PI,
    },
    {
        id: 'lamborghini-revuelto',
        name: 'Lamborghini Revuelto',
        year: '2024',
        category: 'V12 Hybrid',
        engine: '6.5L V12 + Tri-Motor · 1,001 HP',
        glbFile: 'lamborghini_revuelto.glb',
        soundKey: 'kBbDSugoXv8',
        lineup: 1,
    },

    // === WING III: Muscle, JDM & Power SUVs (7 cars) ===
    {
        id: 'dodge-charger-1970',
        name: '1970 Dodge Charger R/T',
        year: 'F&F',
        category: 'Muscle Icon',
        engine: 'Supercharged V8 · 900+ HP',
        glbFile: '1970_dodge_charger_rt_fast_and_furious_edition.glb',
        soundKey: 'WcO_3ymFQd4',
        lineup: 2,
    },
    {
        id: 'mercedes-g63-amg',
        name: 'Mercedes-AMG G 63',
        year: '2020',
        category: 'Luxury Off-Roader',
        engine: '4.0L Biturbo V8 · Akrapovic 700 HP',
        glbFile: '2020_mercedes-benz_g-class_amg_g_63.glb',
        soundKey: '64nLJ-tciVw',
        lineup: 2,
    },
    {
        id: 'cadillac-escalade',
        name: 'Cadillac Escalade',
        year: 'V-Spec',
        category: 'Full-Size SUV',
        engine: '6.2L Supercharged V8 · 682 HP',
        glbFile: 'cadillac_escalade_premium.glb',
        soundKey: 'zo9QMNkB978',
        lineup: 2,
    },
    {
        id: 'ford-f150-raptor-r',
        name: 'Ford F-150 Raptor R',
        year: '2024',
        category: 'Baja Supertruck',
        engine: '5.2L Supercharged V8 · 720 HP',
        glbFile: '2024_ford_f-150_raptor_r.glb',
        soundKey: '0fz3-ovDnDI',
        lineup: 2,
    },
    {
        id: 'land-rover-defender-130',
        name: 'Land Rover Defender 130',
        year: '2024',
        category: 'Overland Custom',
        engine: '5.0L Supercharged V8 · Milltek',
        glbFile: 'land_rover_defender_130_outbound_custom_2024.glb',
        soundKey: '88ityZcdiZw',
        lineup: 2,
    },
    {
        id: 'ram-1500-trx',
        name: 'RAM 1500 TRX',
        year: '2021',
        category: 'Apex Predator',
        engine: '6.2L Supercharged HEMI V8 · 702 HP',
        glbFile: 'Ram_1500_TRX_2021.glb',
        soundKey: 'l_VJ8RHnGNk',
        lineup: 2,
        rotYOffset: Math.PI,
    },
    {
        id: 'nissan-gtr-r35',
        name: 'Nissan GT-R R35',
        year: '2014',
        category: 'Godzilla',
        engine: '3.8L Twin-Turbo V6 · Armytrix Exhaust',
        glbFile: 'nissan_gtr_2014.glb',
        soundKey: 'VP05uih7OS4',
        lineup: 2,
    },
];

const glbUrlCache = new Map();
const soundUrlCache = new Map();

export const getCachedGlbUrl = (glbFile) => glbUrlCache.get(glbFile) || null;
export const getCachedSoundUrl = (soundKey) => soundUrlCache.get(soundKey) || null;

export const resolveCarGlbUrl = async (glbFile) => {
    if (glbUrlCache.has(glbFile)) return glbUrlCache.get(glbFile);
    const loader = findLoaderBySubstring(glbLoaders, glbFile);
    if (!loader) return null;
    const url = await loader();
    if (url) glbUrlCache.set(glbFile, url);
    return url;
};

export const resolveCarSoundUrl = async (soundKey) => {
    if (soundUrlCache.has(soundKey)) return soundUrlCache.get(soundKey);
    const loader = findLoaderBySubstring(audioLoaders, soundKey);
    if (!loader) return null;
    const url = await loader();
    if (url) soundUrlCache.set(soundKey, url);
    return url;
};

const preloadedWings = new Set();

export const preloadWingAssets = (wingIndex = 0) => {
    if (preloadedWings.has(wingIndex)) return;
    preloadedWings.add(wingIndex);

    const wingCars = CAR_CATALOG.filter((c) => c.lineup === wingIndex);
    wingCars.forEach((car, idx) => {
        // Lightly stagger front-to-back so front bays get priority on the network
        setTimeout(() => {
            resolveCarGlbUrl(car.glbFile)
                .then((url) => {
                    if (url) useGLTF.preload(url);
                })
                .catch(() => {});
            resolveCarSoundUrl(car.soundKey).catch(() => {});
        }, idx * 50);
    });
};
