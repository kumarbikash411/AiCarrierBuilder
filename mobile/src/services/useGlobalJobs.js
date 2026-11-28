import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { loadGlobalJobs } from './globalJobs';

export default function useGlobalJobs() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const active = useRef(false);
  const request = useRef(0);

  const load = useCallback(async (force = false) => {
    const id = ++request.current;
    setLoading(true);
    setError(false);
    try {
      const data = await loadGlobalJobs({ force });
      if (active.current && request.current === id) setResult(data);
    } catch {
      if (active.current && request.current === id) setError(true);
    } finally {
      if (active.current && request.current === id) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    active.current = true;
    load();
    return () => { active.current = false; };
  }, [load]));

  return { result, loading, error, refresh: () => load(true) };
}
