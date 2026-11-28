import React, { useRef, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { LocalizedText as Text } from '../context/LanguageContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

const SOURCES = [
  { label: 'Classified vacancies', url: 'https://ncs.gov.in/latest-update' },
  { label: 'Government jobs', url: 'https://ncs.gov.in/job-listing?isGovernmentJob=true' },
  { label: 'Bank and finance jobs', url: 'https://ncs.gov.in/job-listing?functionalAreas=BFSI' },
  { label: 'All jobs', url: 'https://ncs.gov.in/job-listing' },
  { label: 'NCS recruitment news', url: 'https://ncs.gov.in/' },
];

export default function JobUpdatesScreen({ navigation }) {
  const [source, setSource] = useState(SOURCES[0]);
  const [canGoBack, setCanGoBack] = useState(false);
  const browser = useRef(null);

  async function openExternal(url) {
    try {
      if (!/^https:\/\//i.test(url)) throw new Error('Unsupported link');
      await Linking.openURL(url);
    } catch {
      Alert.alert('Could not open website', 'Please try again later.');
    }
  }

  function navigate(request) {
    if (request.url === 'about:blank') return true;
    try {
      const url = new URL(request.url);
      if (url.protocol === 'https:' && (url.hostname === 'ncs.gov.in' || url.hostname === 'www.ncs.gov.in')) return true;
      if (url.protocol === 'https:') openExternal(request.url);
    } catch {
      Alert.alert('Could not open website', 'The link is invalid.');
    }
    return false;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('GlobalJobs')} accessibilityRole="button"><Text style={styles.link}>Browse worldwide IT jobs</Text></TouchableOpacity>
        <Text style={typography.h3}>Official NCS job updates</Text>
        <Text style={[typography.caption, { marginTop: 4 }]}>Live National Career Service pages; verify vacancies and deadlines on the official notice.</Text>
        <View style={styles.sources}>
          {SOURCES.map((item) => (
            <TouchableOpacity key={item.label} style={[styles.chip, source.label === item.label && styles.active]} onPress={() => { if (item !== source) { setCanGoBack(false); setSource(item); } }} accessibilityRole="button" accessibilityState={{ selected: source.label === item.label }}>
              <Text style={styles.chipText}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity onPress={() => openExternal(source.url)}><Text style={styles.link}>Open in browser ↗</Text></TouchableOpacity>
        {canGoBack ? <TouchableOpacity onPress={() => browser.current?.goBack()}><Text style={styles.link}>Back within NCS</Text></TouchableOpacity> : null}
      </View>
      {Platform.OS === 'web' ? (
        <Text style={[typography.caption, styles.webMessage]}>Open the selected page in your browser to view current updates.</Text>
      ) : (
        <WebView
          ref={browser}
          key={source.url}
          source={{ uri: source.url }}
          style={styles.webview}
          onShouldStartLoadWithRequest={navigate}
          onOpenWindow={(event) => openExternal(event.nativeEvent.targetUrl)}
          onNavigationStateChange={(state) => setCanGoBack(state.canGoBack)}
          startInLoadingState
          renderError={() => (
            <View style={styles.webMessage}>
              <Text style={typography.body}>Could not load the NCS page. Check your connection or open it in your browser.</Text>
              <TouchableOpacity onPress={() => browser.current?.reload()}><Text style={styles.link}>Try again</Text></TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, header: { padding: spacing.md },
  sources: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 10 },
  active: { backgroundColor: colors.accent, borderColor: colors.accent }, chipText: { color: colors.textPrimary, fontWeight: '600', fontSize: 12 },
  link: { color: colors.accentAlt, fontWeight: '700', marginTop: spacing.sm }, webview: { flex: 1, backgroundColor: colors.bg },
  webMessage: { flex: 1, padding: spacing.lg },
});
