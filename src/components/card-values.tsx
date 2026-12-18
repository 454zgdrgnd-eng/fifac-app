import { View } from 'react-native';

import { S } from '@/constants/theme';
import { statLabels, type CardKind } from '@/lib/cards';
import { Field, Row } from './ui';

/** Note et 6 stats en texte (saisie du Président). */
export type CardValues = { rating: string; stats: string[] };

export const clampNote = (v: string) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(99, n)) : null;
};

export const toValues = (rating: number | null | undefined, stats: number[] | null | undefined): CardValues => ({
  rating: rating ? String(rating) : '',
  stats: Array.from({ length: 6 }, (_, i) => (stats?.[i] ? String(stats[i]) : '')),
});

/** Valeurs prêtes à enregistrer : la note, et les 6 stats seulement si elles sont toutes remplies. */
export function fromValues(v: CardValues) {
  const nums = v.stats.map(clampNote);
  return { rating: clampNote(v.rating), stats: nums.every((n) => n !== null) ? (nums as number[]) : null };
}

/** Saisie de la note et des 6 stats, avec les intitulés du poste (joueur, gardien) ou de l'arbitre. */
export function CardValuesEditor({
  value,
  onChange,
  position,
  kind,
  ratingLabel = 'Note (1 à 99)',
}: {
  value: CardValues;
  onChange: (v: CardValues) => void;
  position: string | null | undefined;
  kind?: CardKind;
  ratingLabel?: string;
}) {
  const labels = statLabels(position, kind);
  return (
    <View style={{ gap: S.sm }}>
      <Field
        label={ratingLabel}
        value={value.rating}
        onChangeText={(rating) => onChange({ ...value, rating })}
        keyboardType="number-pad"
        maxLength={2}
      />
      <Row style={{ flexWrap: 'wrap', gap: S.sm }}>
        {labels.map((l, i) => (
          <View key={l} style={{ width: '30%' }}>
            <Field
              label={l}
              value={value.stats[i]}
              onChangeText={(t) => onChange({ ...value, stats: value.stats.map((x, j) => (j === i ? t : x)) })}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
        ))}
      </Row>
    </View>
  );
}
