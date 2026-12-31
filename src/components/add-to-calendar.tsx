import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';

import { Button } from '@/components/ui';
import { toast } from '@/hooks/use-admin';

type Props = {
  title: string;
  /** Date ISO : avec l'heure (AAAA-MM-JJTHH:MM…) ou sans (AAAA-MM-JJ, journée entière). */
  date: string | null | undefined;
  durationMin: number;
  location?: string | null;
  notes?: string | null;
};

/**
 * « Ajouter à mon calendrier » : ouvre la fiche « Nouvel événement » du téléphone, déjà remplie
 * (titre, date, lieu), avec un rappel la veille et 2 h avant. La personne n'a plus qu'à appuyer sur Ajouter.
 */
export function AddToCalendar({ title, date, durationMin, location, notes }: Props) {
  if (Platform.OS === 'web' || !date) return null;

  const add = async () => {
    try {
      // Accès en écriture seule : l'appli ajoute l'événement sans pouvoir lire le reste du calendrier
      const perm = await Calendar.requestCalendarPermissions(true);
      if (!perm.granted) {
        toast(
          'Calendrier',
          Platform.OS === 'ios'
            ? 'Autorise la FIFAC à ajouter des événements dans Réglages > Confidentialité > Calendriers.'
            : 'Autorise la FIFAC à accéder au calendrier dans Paramètres > Applications > FIFAC > Autorisations.',
        );
        return;
      }
      const allDay = date.length <= 10;
      const start = allDay ? new Date(`${date}T00:00:00`) : new Date(date);
      const end = allDay ? start : new Date(start.getTime() + durationMin * 60_000);
      const calendar =
        Platform.OS === 'ios'
          ? Calendar.getDefaultCalendarSync()
          : ((await Calendar.getCalendars()).find((c) => c.isPrimary && c.allowsModifications) ??
            (await Calendar.getCalendars()).find((c) => c.allowsModifications));
      if (!calendar) throw new Error('Aucun calendrier disponible sur ce téléphone.');
      await calendar.addEventWithForm({
        title,
        startDate: start,
        endDate: end,
        allDay,
        location: location ?? undefined,
        notes: notes ?? undefined,
        // Rappels : la veille, puis 2 h avant (ou le matin même pour une journée entière)
        alarms: allDay
          ? [{ relativeOffset: -12 * 60 }, { relativeOffset: 8 * 60 }]
          : [{ relativeOffset: -24 * 60 }, { relativeOffset: -120 }],
      });
    } catch (e) {
      toast('Calendrier', e instanceof Error ? e.message : "Impossible d'ajouter l'événement.");
    }
  };

  return <Button title="Ajouter à mon calendrier" icon="calendar-outline" variant="ghost" onPress={add} />;
}
