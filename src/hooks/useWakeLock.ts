import { useCallback, useEffect, useRef, useState } from 'react';

export function useWakeLock() {
  const [isSupported] = useState<boolean>(
    () => typeof navigator !== 'undefined' && 'wakeLock' in navigator
  );
  const [isActive, setIsActive] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const desiredRef = useRef<boolean>(false);

  const requestWakeLock = useCallback(async () => {
    if (!isSupported) {
      setError('Screen Wake Lock is unavailable in this browser.');
      return false;
    }
    try {
      desiredRef.current = true;
      const sentinel = await navigator.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setIsActive(true);
      setError(null);
      sentinel.addEventListener('release', () => {
        setIsActive(false);
      });
      return true;
    } catch {
      desiredRef.current = false;
      setIsActive(false);
      setError('Could not keep screen awake in this view.');
      return false;
    }
  }, [isSupported]);

  const releaseWakeLock = useCallback(async () => {
    desiredRef.current = false;
    if (sentinelRef.current) {
      try {
        await sentinelRef.current.release();
      } catch {
        // Ignore release errors
      }
      sentinelRef.current = null;
    }
    setIsActive(false);
  }, []);

  const toggleWakeLock = useCallback(async () => {
    if (isActive) {
      await releaseWakeLock();
    } else {
      await requestWakeLock();
    }
  }, [isActive, releaseWakeLock, requestWakeLock]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && desiredRef.current && !sentinelRef.current) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinelRef.current) {
        sentinelRef.current.release().catch(() => {});
      }
    };
  }, [requestWakeLock]);

  return {
    isSupported,
    isActive,
    error,
    requestWakeLock,
    releaseWakeLock,
    toggleWakeLock,
  };
}
