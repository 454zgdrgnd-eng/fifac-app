import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';

/**
 * Android : contrairement à l'iPhone, la vue web d'Android ne sait pas afficher un PDF.
 * On dessine donc les pages avec PDF.js (la bibliothèque de Firefox), chargée depuis cdnjs.
 * Non interactif : la première page en aperçu ; interactif : toutes les pages, défilement et zoom.
 */
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';

const page = (uri: string, all: boolean) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=${all ? 5 : 1}, user-scalable=${all ? 'yes' : 'no'}">
<style>
  html,body{margin:0;padding:0;background:${all ? '#000' : '#F4F1EA'}}
  canvas{display:block;width:100%;height:auto;margin:0 auto ${all ? '8px' : '0'};background:#fff}
  #msg{color:#888;font:15px -apple-system,Roboto,sans-serif;text-align:center;padding:40px 16px}
</style>
<script src="${PDFJS}/pdf.min.js"></script>
</head><body><div id="msg">Chargement de la une…</div><script>
(async function () {
  var msg = document.getElementById('msg');
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '${PDFJS}/pdf.worker.min.js';
    var pdf = await pdfjsLib.getDocument(${JSON.stringify(uri)}).promise;
    msg.remove();
    var n = ${all ? 'pdf.numPages' : '1'};
    var ratio = Math.min(window.devicePixelRatio || 2, 3);
    for (var i = 1; i <= n; i++) {
      var p = await pdf.getPage(i);
      var base = p.getViewport({ scale: 1 });
      var vp = p.getViewport({ scale: (document.body.clientWidth * ratio) / base.width });
      var c = document.createElement('canvas');
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      document.body.appendChild(c);
      await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    }
  } catch (e) {
    msg.textContent = 'Impossible d\\'afficher la une. Vérifie ta connexion.';
  }
})();
</script></body></html>`;

export function PdfView({ uri, interactive, style }: { uri: string; interactive?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[{ overflow: 'hidden', backgroundColor: interactive ? '#000' : '#F4F1EA' }, style]}
      pointerEvents={interactive ? 'auto' : 'none'}>
      <WebView
        source={{ html: page(uri, !!interactive), baseUrl: 'https://lafifac.app/' }}
        originWhitelist={['*']}
        allowFileAccess
        allowFileAccessFromFileURLs
        mixedContentMode="never"
        scrollEnabled={!!interactive}
        setBuiltInZoomControls={!!interactive}
        setDisplayZoomControls={false}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
