import { createElement } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

/** Version web : le PDF dans un cadre du navigateur. */
export function PdfView({ uri, interactive, style }: { uri: string; interactive?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#F4F1EA' }, style]} pointerEvents={interactive ? 'auto' : 'none'}>
      {createElement('iframe', {
        src: `${uri}#toolbar=0&view=FitH`,
        style: { border: 0, width: '100%', height: '100%' },
        title: 'Une du Journal',
      })}
    </View>
  );
}
