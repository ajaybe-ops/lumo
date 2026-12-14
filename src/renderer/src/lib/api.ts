import type { LumomamtoApi, PlatformInfo } from '@shared/types';
import { useEffect, useState } from 'react';
import { errorMessage } from './cn';

export const api: LumomamtoApi = window.lumomamto;

export function usePlatformInfo(): PlatformInfo | null {
  const [info, setInfo] = useState<PlatformInfo | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .getPlatformInfo()
      .then((value) => {
        if (!cancelled) setInfo(value);
      })
      .catch((error: unknown) => {
        console.error(errorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return info;
}
