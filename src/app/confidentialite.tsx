import { LegalSections } from '@/components/legal-page';
import { Screen } from '@/components/ui';
import { PRIVACY } from '@/constants/legal';

/** Politique de confidentialité, lisible dans l'appli (et publiée en ligne pour l'App Store). */
export default function Confidentialite() {
  return (
    <Screen>
      <LegalSections sections={PRIVACY} />
    </Screen>
  );
}
