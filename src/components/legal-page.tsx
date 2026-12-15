import { View } from 'react-native';

import { C, S } from '@/constants/theme';
import { LEGAL_UPDATED, type LegalSection } from '@/constants/legal';
import { Card, T } from './ui';

/** Texte légal (règles, confidentialité) : une carte par partie. */
export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <View style={{ gap: S.md }}>
      {sections.map((s) => (
        <Card key={s.title} style={{ gap: S.sm }}>
          <T style={{ fontWeight: '900', color: C.gold }}>{s.title}</T>
          {s.paragraphs.map((p, i) => (
            <T key={i} style={{ color: C.text, lineHeight: 22 }}>
              {p}
            </T>
          ))}
        </Card>
      ))}
      <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
        Mis à jour le {LEGAL_UPDATED}
      </T>
    </View>
  );
}
