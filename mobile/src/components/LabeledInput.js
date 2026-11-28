import React from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { LocalizedText as Text, translatedPlaceholder, useLanguage } from '../context/LanguageContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

export default function LabeledInput({ label, style, multiline, ...props }) {
  const { translate, requestTranslation, isRTL } = useLanguage();
  return (
    <View style={{ marginBottom: spacing.sm }}>
      {label ? <Text style={[typography.label, { marginBottom: 6 }]}>{label}</Text> : null}
      <TextInput
        style={[styles.input, isRTL && styles.rtlInput, multiline && styles.multiline, style]}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        {...props}
        placeholder={translatedPlaceholder(props.placeholder, translate, requestTranslation)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: colors.surfaceAlt, color: colors.textPrimary, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 12, fontSize: 14, }, multiline: { minHeight: 80, textAlignVertical: 'top' },
  rtlInput: { writingDirection: 'rtl', textAlign: 'right' },
});
