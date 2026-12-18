import { useState, Suspense, useEffect, useCallback, lazy } from 'react';
import { Canvas, useThree, useLoader } from '@react-three/fiber';
import { Preload, useTexture, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';

import Preloader from './components/dom/Preloader';
import PaperTransition from './components/dom/PaperTransition';
import { AudioProvider, useAudio } from './context/AudioManager';
import { initAudio } from './utils/audioManager';
import { PerformanceProvider, usePerformance } from './context/PerformanceContext';
import { SceneProvider, useScene } from './context/SceneContext';
import NavigationUI from './components/ui/NavigationUI';
import GlobalOverlay from './components/ui/GlobalOverlay';
import ScreenReaderOverlay from './components/ui/ScreenReaderOverlay';
import DreamGarageHUD from './components/canvas/rooms/DreamGarage/DreamGarageHUD';
import GalleryHoverHUD from './components/canvas/rooms/Gallery/GalleryHoverHUD';
import { useDocumentMeta } from './hooks/useDocumentMeta';
import posthog from 'posthog-js';
import { loadContentData, preloadBrowserImage } from './hooks/useData';
import { CORRIDOR_PALETTE } from './config/corridorPalette';

// Initialize PostHog only if a key is configured (analytics optional)
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY;
if (POSTHOG_KEY) {
  posthog.init(POSTHOG_KEY, {
    api_host: import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com',
    person_profiles: 'identified_only',
  });
}

const ResponsiveCameraFov = () => {
  const { camera, size } = useThree();
  useEffect(() => {
    if (!camera || !size.height) return;
    const aspect = size.width / size.height;
    const targetFov = aspect < 0.65 ? 88 : aspect < 0.85 ? 78 : aspect < 1.1 ? 66 : 60;
    if (camera.fov !== targetFov) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height]);
  return null;
};

// Lazy load the heavy 3D experience
const Experience = lazy(() => import('./components/canvas/Experience'));

import './styles/main.scss';

// --- CONDITIONAL ASSET PRELOADING ---
// On high-end devices, preloads everything for zero stutter.
// On mobile/low-end devices, only preloads core textures to prevent Out Of Memory crashes.
import { 
  ENTRANCE_TEXTURES, 
  CORRIDOR_TEXTURES, 
  UI_TEXTURES,
  PRELOAD_ALL, 
  PRELOAD_LOADER,
  ABOUT_TEXTURES,
  IMAGE_ASSETS,
  POSITIONAL_AUDIO_LIST,
  filterTexturesByDevice
} from './config/texturePreloadList';
import { TextureLoader, AudioLoader } from 'three';

const isMobileDevice = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
const isWeakCPU = typeof navigator.hardwareConcurrency !== 'undefined' && navigator.hardwareConcurrency <= 4;
const isLowRAM = typeof navigator.deviceMemory !== 'undefined' && navigator.deviceMemory <= 4;
const isSmallScreen = typeof window !== 'undefined' && window.innerWidth < 450;
const isLowEnd = isMobileDevice || isWeakCPU || isLowRAM || isSmallScreen;

// Refined check for "hover capability" (non-touch devices should have hover: hover)
// Laptops with touch screens (which also have a mouse/trackpad) will return true here.
const supportsHover = typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches;

// Trigger Three.js preloads at module level (as standard for Drei)
if (isLowEnd) {
  const CORE_TEXTURES = [...ENTRANCE_TEXTURES, ...CORRIDOR_TEXTURES, ...UI_TEXTURES, ...IMAGE_ASSETS];
  const filteredCore = filterTexturesByDevice(CORE_TEXTURES, supportsHover);
  const filteredAbout = filterTexturesByDevice(ABOUT_TEXTURES, supportsHover);

  filteredCore.forEach(path => useTexture.preload(path));
  filteredAbout.forEach(path => useLoader.preload(TextureLoader, path));
} else {
  const filteredAll = filterTexturesByDevice(PRELOAD_ALL, supportsHover);
  const filteredLoader = filterTexturesByDevice(PRELOAD_LOADER, supportsHover);
  
  filteredAll.forEach(path => useTexture.preload(path));
  filteredLoader.forEach(path => useLoader.preload(TextureLoader, path));
}

// --- AUDIO PRELOAD (fixes first-entry stall) ---
// drei's <PositionalAudio> calls useLoader(AudioLoader, url), which SUSPENDS React
// until the file is fetched AND decoded. Warmup rooms skip audio (!isWarmup), so
// without this the first entry into each room froze ~4s. useLoader.preload writes
// to the exact same cache useLoader reads (same [loader, ...keys] key).
// Door sounds are tiny and always needed; ambient loops (~7MB decoded) are skipped
// on low-end devices, which keep the original lazy behaviour.
const DOOR_AUDIO = POSITIONAL_AUDIO_LIST.filter(p => p.includes('drzwi'));
const AMBIENT_AUDIO = POSITIONAL_AUDIO_LIST.filter(p => !p.includes('drzwi'));
DOOR_AUDIO.forEach(url => useLoader.preload(AudioLoader, url));
if (!isLowEnd) {
  AMBIENT_AUDIO.forEach(url => useLoader.preload(AudioLoader, url));
}

// Helper component to handle global audio enable on interaction
const GlobalAudioEnabler = () => {
  const { enableAudio } = useAudio();
  useEffect(() => {
    const handleInteraction = () => enableAudio();
    window.addEventListener('click', handleInteraction, { once: true });
    window.addEventListener('touchstart', handleInteraction, { once: true });
    window.addEventListener('keydown', handleInteraction, { once: true });
    return () => {
      window.removeEventListener('click', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
    };
  }, [enableAudio]);
  return null;
};

// Scene background using corridor wall texture (static, no animation)
const PaperSceneBackground = () => {
  const { scene } = useThree();
  const texture = useTexture('/textures/paper-texture.webp');

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    scene.background = texture;

    return () => {
      scene.background = null;
    };
  }, [scene, texture]);

  return null;
};

const ContentSecurityGuard = () => {
  useEffect(() => {
    const isEditable = (target) =>
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

    const onContextMenu = (e) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    };

    const onCopyCut = (e) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    };

    const onDragStart = (e) => {
      if (!isEditable(e.target)) {
        e.preventDefault();
      }
    };

    const onKeyDown = (e) => {
      if (!import.meta.env.PROD) return;
      const key = e.key?.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // Block DevTools, View Source, Save Page, Print in production
      if (
        e.key === 'F12' ||
        (mod && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (mod && (key === 'u' || key === 's' || key === 'p'))
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('copy', onCopyCut);
    document.addEventListener('cut', onCopyCut);
    document.addEventListener('dragstart', onDragStart);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('copy', onCopyCut);
      document.removeEventListener('cut', onCopyCut);
      document.removeEventListener('dragstart', onDragStart);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);

  return null;
};

// Bridge component to use hooks inside SceneProvider
// Handles dynamic meta tags + deep link auto-teleport
function DocumentMetaBridge() {
  useDocumentMeta();

  const { initialRoom, deeplinkHandled, hasEntered, teleportTo } = useScene();

  // Deep linking: if user lands on e.g. /gallery, auto-teleport after scene loads
  useEffect(() => {
    if (initialRoom && hasEntered && !deeplinkHandled.current) {
      deeplinkHandled.current = true;

      // Small delay to let the corridor render first
      setTimeout(() => teleportTo(initialRoom), 300);
    }
  }, [initialRoom, hasEntered, teleportTo, deeplinkHandled]);

  return null;
}

function AppContent() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  // Use Performance Context
  const { settings, downgradeTier, tier, hasWebGL } = usePerformance();

  // Force initialize audio in the background on mount
  useEffect(() => {
    initAudio();
  }, []);

  const handleSceneReady = useCallback(() => {
    requestAnimationFrame(() => {
      setSceneReady(true);
    });
  }, []);

  if (!hasWebGL) {
    return (
      <div style={{
        minHeight: '100dvh',
        background: '#f6f3ec',
        color: '#262420',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        textAlign: 'center',
        fontFamily: "'Inter', sans-serif",
      }}>
        <h1 style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>Manas Bandhu (@cnomo_editz)</h1>
        <p style={{ maxWidth: '460px', color: '#4a463f', marginBottom: '1.25rem' }}>
          Video Editor, Motion Designer & Web Developer. Your browser has 3D WebGL disabled or unavailable, so here are quick links to my work:
        </p>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <a href="https://github.com/Manas96-afk" target="_blank" rel="noopener noreferrer" style={{ padding: '10px 16px', border: '2px solid #262420', borderRadius: '8px', color: '#262420', textDecoration: 'none', fontWeight: 600 }}>GitHub Projects</a>
          <a href="https://www.youtube.com/@cnomo_editz" target="_blank" rel="noopener noreferrer" style={{ padding: '10px 16px', border: '2px solid #262420', borderRadius: '8px', color: '#262420', textDecoration: 'none', fontWeight: 600 }}>YouTube (@cnomo_editz)</a>
          <a href="https://www.linkedin.com/in/manas-bandhu/" target="_blank" rel="noopener noreferrer" style={{ padding: '10px 16px', border: '2px solid #262420', borderRadius: '8px', color: '#262420', textDecoration: 'none', fontWeight: 600 }}>LinkedIn</a>
        </div>
      </div>
    );
  }

  return (
    <AudioProvider>
      <SceneProvider>
        <DocumentMetaBridge />
        <GlobalAudioEnabler />
        <ContentSecurityGuard />
        <div className="app">
          {/* Full screen 3D Canvas */}
          <div className="canvas-wrapper">
            <Canvas
              camera={{
                position: [0, 0.2, 28],
                fov: 60,
                near: 0.1,
                far: 150
              }}
              gl={{
                antialias: settings.antialias,
                alpha: false,
                powerPreference: settings.powerPreference,
                localClippingEnabled: true
                // failIfMajorPerformanceCaveat omitted: software-rendered
                // devices must still run (slower) instead of a blank screen —
                // tiers + PerformanceMonitor already guard FPS
              }}
              dpr={settings.dpr}
              shadows={settings.shadows}
            >
              <color attach="background" args={[CORRIDOR_PALETTE.atmosphere]} />
              <fog attach="fog" args={[CORRIDOR_PALETTE.fog, 15, 50]} />
              <ResponsiveCameraFov />

              {/* Scale performance down if fps drops */}
              <PerformanceMonitor
                onDecline={() => downgradeTier()}
                flipflops={3}
                onFallback={() => downgradeTier()}
              />

              {/* Advanced FPS & Performance Monitor */}
              {/* <Perf position="top-left" minimal={false} /> */}

              <Suspense fallback={null}>
                <Experience
                  isLoaded={isLoaded}
                  onSceneReady={handleSceneReady}
                  performanceTier={tier}
                />
                {tier !== 'LOW' && <Preload all />}
              </Suspense>
            </Canvas>
          </div>

          {/* Navigation UI - Hamburger, Map, Back, Audio */}
          {isLoaded && (
            <>
              <NavigationUI />
              <GlobalOverlay />
              <PaperTransition />
              <ScreenReaderOverlay />
              <DreamGarageHUD />
              <GalleryHoverHUD />
            </>
          )}

          {/* 2D Preloader */}
          <Preloader
            ready={sceneReady}
            onComplete={() => setIsLoaded(true)}
          />
        </div>
      </SceneProvider>
    </AudioProvider>
  );
}

import { AchievementsProvider } from './context/AchievementsContext';

export default function App() {
  // Preload browser-based images (for standard <img> tags) immediately upon mounting App
  // This ensures they are in the network waterfall during the initial loading phase.
  useEffect(() => {
    // Eagerly preload local content data and images
    loadContentData();

    const filteredImages = filterTexturesByDevice(IMAGE_ASSETS, supportsHover);
    // console.log(`[Preload] Triggering browser-level image preloads for ${filteredImages.length} assets.`);
    filteredImages.forEach(path => preloadBrowserImage(path));
  }, []);

  return (
    <PerformanceProvider>
      <AchievementsProvider>
        <AppContent />
      </AchievementsProvider>
    </PerformanceProvider>
  );
}
