import { useState, useEffect } from 'react';

function detectMobileApp() {
  if (typeof window === 'undefined') return false;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true;
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    window.navigator?.userAgent || ''
  );
  const isNarrow = window.innerWidth < 900;
  return Boolean(isStandalone || isMobileUA || isNarrow);
}

export function useIsMobileApp() {
  const [isMobileApp, setIsMobileApp] = useState(detectMobileApp);

  useEffect(() => {
    const update = () => setIsMobileApp(detectMobileApp());
    const onOrientationChange = () => setTimeout(update, 100);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', onOrientationChange);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', onOrientationChange);
    };
  }, []);

  return isMobileApp;
}
