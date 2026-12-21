import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Card, Field, ListGroup, ListRow, Loading, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { closeSeason } from '@/lib/card-admin';
import { getCareers } from '@/lib/career';
import { CARD_KINDS, currentSeason, FAMILIES, KIND_ORDER, type CardKind, type CardSeason } from '@/lib/cards';

/** Cartes que le Président peut donner (la carte or, Président et Orga viennent toutes seules). */
const GIVABLE = KIND_ORDER.filter((k) => !['base', 'president', 'orga'].includes(k));

const nextLabel = (label: string) => {
  const m = /^(\d{4})-(\d{4})$/.exec(label.trim());
  return m ? `${Number(m[1]) + 1}-${Number(m[2]) + 1}` : '';
};

/** Espace président : les cartes FIFAC. Donner une carte, révéler, clore la saison. */
export default function CartesFifac() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(async () => {
    const [careers, seasons] = await Promise.all([getCareers(), backend.list<CardSeason>('card_seasons').catch(() => [] as CardSeason[])]);
    return { careers, seasons };
  });
  const [label, setLabel] = useState<string | null>(null);
  if (!ok || !data) return <Loading />;

  const season = currentSeason(data.seasons);
  const pending = data.careers.reduce((n, c) => n + c.pendingCards.length, 0);
  const goat = data.careers.find((c) => c.cards.some((x) => x.kind === 'goat'));
  const count = (k: CardKind) =>
    data.careers.reduce((n, c) => n + c.allCards.filter((x) => x.kind === k && (!season || x.season === season.id)).length, 0);
  const newLabel = label ?? nextLabel(season?.label ?? '');

  return (
    <Screen>
      <ListGroup>
        <ListRow
          icon="sparkles"
          title="Cartes à révéler"
          value={pending ? String(pending) : 'aucune'}
          onPress={() => router.push('/admin/cartes-a-reveler')}
        />
        <ListRow icon="albums" title="Collection FIFAC" onPress={() => router.push('/collection')} />
        <ListRow icon="person" title="GOAT actuel" value={goat?.cardName ?? 'personne'} chevron={false} />
      </ListGroup>

      <T variant="small" style={{ color: C.muted }}>
        Touche un type de carte pour la donner à un ou plusieurs joueurs. Elle arrive dans « Cartes à révéler ».
      </T>
      {FAMILIES.map((f) => {
        const kinds = GIVABLE.filter((k) => CARD_KINDS[k].family === f.id);
        if (!kinds.length) return null;
        return (
          <ListGroup key={f.id} title={`${f.emoji} ${f.title}${f.seasonal ? '' : ' · à vie'}`}>
            {kinds.map((k) => (
              <ListRow
                key={k}
                title={CARD_KINDS[k].name}
                subtitle={CARD_KINDS[k].auto ? 'Préparée aussi toute seule' : null}
                value={count(k) ? `${count(k)} cette saison` : null}
                onPress={() => router.push({ pathname: '/admin/cartes-speciales/[type]', params: { type: k } })}
              />
            ))}
          </ListGroup>
        );
      })}

      <Card style={{ gap: S.md }}>
        <T variant="label">Saison {season?.label ?? ''}</T>
        <T variant="small" style={{ color: C.muted }}>
          À la fin de la saison, clos-la : les cartes de la saison (performance, compétitions, excellence annuelle) quittent les profils et
          restent dans la Collection. Les cartes à vie (carrière, héritage, GOAT) restent.
        </T>
        <Field label="Nom de la nouvelle saison" value={newLabel} onChangeText={setLabel} placeholder="2027-2028" />
        <Button
          title="Clore la saison"
          icon="flag-outline"
          variant="danger"
          disabled={newLabel.trim().length < 2}
          onPress={() =>
            confirm(
              `Clore la saison ${season?.label ?? ''} ?`,
              `La saison ${newLabel.trim()} commence. Les cartes de la saison quittent les profils (elles restent dans la Collection). Impossible d'annuler.`,
              async () => {
                try {
                  await closeSeason(newLabel.trim());
                  toast('Nouvelle saison 🎉', newLabel.trim());
                  setLabel(null);
                  reload();
                } catch (e) {
                  toast('Erreur', e instanceof Error ? e.message : String(e));
                }
              },
            )
          }
        />
      </Card>
    </Screen>
  );
}
