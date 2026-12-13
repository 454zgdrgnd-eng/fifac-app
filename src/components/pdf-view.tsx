import { Paths } from 'expo-file-system';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';

/** Affiche un PDF (une du Journal). Non interactif : sert d'aperçu ; interactif : on fait défiler et on zoome. */
export function PdfView({ uri, interactive, style }: { uri: string; interactive?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#F4F1EA' }, style]} pointerEvents={interactive ? 'auto' : 'none'}>
      <WebView
        source={{ uri }}
        originWhitelist={['*']}
        allowFileAccess
        allowingReadAccessToURL={uri.startsWith('file:') ? Paths.document.uri : undefined}
        scrollEnabled={!!interactive}
        bounces={false}
        style={StyleSheet.absoluteFill}
        startInLoadingState
      />
    </View>
  );
}
