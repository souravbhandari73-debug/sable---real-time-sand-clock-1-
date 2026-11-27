import { useCallback, useEffect, useState } from 'react';

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function useDeviceTilt(enabled: boolean) {
  const [tiltAngle, setTiltAngle] = useState<number>(0);
  const [needsPermission, setNeedsPermission] = useState<boolean>(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);

  useEffect(() => {
    if (!enabled) {
      setTiltAngle(0);
      return;
    }

    const DOE = window.DeviceOrientationEvent as unknown as
      | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> })
      | undefined;

    if (DOE && typeof DOE.requestPermission === 'function' && !permissionGranted) {
      setNeedsPermission(true);
      return;
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null) return;
      // gamma is left-to-right tilt in degrees [-90, 90]
      const clampedDeg = Math.max(-28, Math.min(28, e.gamma));
      const radians = (clampedDeg * Math.PI) / 180;
      setTiltAngle(radians * 0.75);
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [enabled, permissionGranted]);

  const requestTiltPermission = useCallback(async () => {
    const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const result = await DOE.requestPermission();
        if (result === 'granted') {
          setPermissionGranted(true);
          setNeedsPermission(false);
          return true;
        }
      } catch {
        return false;
      }
    }
    setNeedsPermission(false);
    return false;
  }, []);

  return {
    tiltAngle,
    needsPermission,
    requestTiltPermission,
    setManualTilt: setTiltAngle,
  };
}
