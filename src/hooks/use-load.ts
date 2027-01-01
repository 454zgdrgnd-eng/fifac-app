import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { onBackOnline } from '@/lib/offline';

/**
 * Charge des données, les recharge à chaque retour sur l'écran,
 * et (optionnel) toutes les `pollMs` millisecondes (scores en direct).
 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = [], pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const key = JSON.stringify(deps);

  const run = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      if (mode === 'refresh') setRefreshing(true);
      try {
        const d = await fnRef.current();
        setData(d);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Erreur de chargement');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
      // `key` relance le chargement quand les paramètres changent
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [key],
  );

  useFocusEffect(
    useCallback(() => {
      run('silent');
    }, [run]),
  );

  // Le réseau revient : on recharge tout seul
  useEffect(() => onBackOnline(() => run('silent')), [run]);

  useEffect(() => {
    if (!pollMs) return;
    const t = setInterval(() => run('silent'), pollMs);
    return () => clearInterval(t);
  }, [pollMs, run]);

  return {
    data,
    error,
    loading,
    refreshing,
    refresh: () => run('refresh'),
    reload: () => run('silent'),
  };
}
