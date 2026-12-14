import { requireOptionalNativeModule } from 'expo';

import { backend } from './backend';

type PdfModule = { renderPdfAsync?: (uri: string, width: number) => Promise<string[]> };

/** Module natif local (modules/subject-lift) : absent sur le web et dans Expo Go. */
const native = requireOptionalNativeModule<PdfModule>('SubjectLift');

/** On sait transformer un PDF en images sur ce téléphone. */
export const canRenderPdf = () => !!native?.renderPdfAsync;

/**
 * Transforme une une en PDF en images (une par page) et les envoie avec le journal,
 * pour l'afficher page après page comme les autres unes. Renvoie null si ce n'est pas possible.
 */
export async function pdfToPages(pdfUri: string): Promise<string[] | null> {
  if (!native?.renderPdfAsync) return null;
  try {
    const files = await native.renderPdfAsync(pdfUri, 1242);
    const stamp = Date.now();
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) urls.push(await backend.upload('journal', `une-${stamp}-${i + 1}.jpg`, files[i], 'image/jpeg'));
    return urls.length ? urls : null;
  } catch {
    return null;
  }
}
