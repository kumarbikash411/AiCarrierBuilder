import React from 'react';
import { Alert, Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { colors, spacing, typography } from '../theme/tokens';

const COMPANIES = [
  { name: 'Cognizant', url: 'https://careers.cognizant.com/global-en/jobs/' },
  { name: 'Wipro', url: 'https://careers.wipro.com/' },
  { name: 'Tech Mahindra', url: 'https://careers.techmahindra.com/' },
];

export default function IndianCompanyCareers() {
  async function open(url) {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Could not open website', 'Please try again later.');
    }
  }
  return (
    <View style={styles.container}>
      <Text style={typography.h3}>Indian MNC career sites</Text>
      <Text style={[typography.caption, styles.note]}>Open official company listings. These sites are not included in the automatic calendar feed.</Text>
      <View style={styles.links}>
        {COMPANIES.map((company) => (
          <TouchableOpacity key={company.name} onPress={() => open(company.url)} accessibilityRole="link">
            <Text style={styles.link}>{company.name} ↗</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginVertical: spacing.md },
  note: { marginTop: spacing.xs },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  link: { color: colors.accentAlt, fontWeight: '700' },
});
