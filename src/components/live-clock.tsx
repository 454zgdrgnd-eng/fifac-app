import { useEffect, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

import { C } from '@/constants/theme';
import { atHalfTime, clockRunning, fmtClock, remainingMs } from '@/lib/clock';
import type { Match } from '@/lib/types';

/** Temps restant d'un match en direct (chrono de l'arbitre), mis à jour chaque seconde. */
export function LiveClock({ match, style }: { match: Match; style?: StyleProp<TextStyle> }) {
  const [now, setNow] = useState(() => Date.now());
  const running = clockRunning(match);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  if (match.status !== 'en_direct' || (!running && !match.clock_elapsed_ms)) return null;
  if (atHalfTime(match)) return <Text style={[{ color: C.gold, fontWeight: '900' }, style]}>Mi-temps</Text>;
  const rem = remainingMs(match, now);
  return (
    <Text style={[{ color: rem <= 0 ? C.live : C.gold, fontWeight: '900', fontVariant: ['tabular-nums'] }, style]}>
      {rem < 0 ? `+${fmtClock(-rem)}` : fmtClock(rem)}
      {running ? '' : ' · pause'}
    </Text>
  );
}
