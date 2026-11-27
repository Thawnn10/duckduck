import { useEffect, useState } from 'react';
import { UILayoutMode } from '../types/game';

export type DeviceProfile = 'pc' | 'mobile';
export type LayoutVariant = 'pc' | 'mobile-landscape' | 'mobile-portrait';

export interface ResponsiveViewport {
  width: number;
  height: number;
  isPortrait: boolean;
  isTouch: boolean;
  isCompact: boolean;
  isShortLandscape: boolean;
  isLargeMobile: boolean;
  isMobile: boolean;
  isPC: boolean;
  isNativeAPK: boolean;
  deviceProfile: DeviceProfile;
  layoutVariant: LayoutVariant;
}

function detectTouchCapability(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet|DuckCatcherAPK/i.test(navigator.userAgent);
  const iPadOS = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  return coarse || mobileUA || iPadOS;
}

function readViewport(preferredLayout: UILayoutMode = 'auto'): ResponsiveViewport {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 720,
      isPortrait: false,
      isTouch: false,
      isCompact: false,
      isShortLandscape: false,
      isLargeMobile: false,
      isMobile: false,
      isPC: true,
      isNativeAPK: false,
      deviceProfile: 'pc',
      layoutVariant: 'pc',
    };
  }

  const w = Math.round(window.visualViewport?.width ?? window.innerWidth);
  const h = Math.round(window.visualViewport?.height ?? window.innerHeight);
  const isPortrait = h > w;
  const minDim = Math.min(w, h);
  const isNativeAPK = /DuckCatcherAPK/i.test(navigator.userAgent);
  const isTouch = detectTouchCapability();

  let deviceProfile: DeviceProfile;
  if (preferredLayout === 'pc' || preferredLayout === 'mobile') {
    deviceProfile = preferredLayout;
  } else if (isNativeAPK || isTouch || minDim < 600 || w < 900) {
    deviceProfile = 'mobile';
  } else {
    deviceProfile = 'pc';
  }

  const isMobile = deviceProfile === 'mobile';
  const layoutVariant: LayoutVariant = isMobile
    ? isPortrait
      ? 'mobile-portrait'
      : 'mobile-landscape'
    : 'pc';

  return {
    width: w,
    height: h,
    isPortrait,
    isTouch: Boolean(isTouch || isMobile),
    isCompact: isMobile || w < 640 || h < 450,
    isShortLandscape: !isPortrait && h < 480,
    isLargeMobile: isMobile && minDim >= 560,
    isMobile,
    isPC: !isMobile,
    isNativeAPK,
    deviceProfile,
    layoutVariant,
  };
}

export function useResponsiveUI(preferredLayout: UILayoutMode = 'auto'): ResponsiveViewport {
  const [state, setState] = useState<ResponsiveViewport>(() => readViewport(preferredLayout));

  useEffect(() => {
    const update = () => setState(readViewport(preferredLayout));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [preferredLayout]);

  return state;
}
