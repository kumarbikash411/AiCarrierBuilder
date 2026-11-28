import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { colors, spacing, typography } from '../theme/tokens';
import { localDateKey } from '../utils/jobCalendar';

export default function CalendarGrid({ month, selected, dates, onSelect, onMoveMonth }) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <>
      <View style={styles.monthRow}>
        <TouchableOpacity onPress={() => onMoveMonth(-1)} accessibilityLabel="Previous month" accessibilityRole="button"><Text style={styles.arrow}>‹</Text></TouchableOpacity>
        <Text style={typography.h3}>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Text>
        <TouchableOpacity onPress={() => onMoveMonth(1)} accessibilityLabel="Next month" accessibilityRole="button"><Text style={styles.arrow}>›</Text></TouchableOpacity>
      </View>
      <View style={styles.grid}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => <Text key={index} style={styles.weekday}>{day}</Text>)}
        {Array.from({ length: firstDay }, (_, index) => <View key={`empty-${index}`} style={styles.day} />)}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const date = localDateKey(new Date(month.getFullYear(), month.getMonth(), index + 1));
          return (
            <TouchableOpacity key={date} style={styles.day} onPress={() => onSelect(date)} accessibilityLabel={date} accessibilityRole="button" accessibilityState={{ selected: date === selected }}>
              <View style={[styles.dayCircle, date === selected && styles.selectedDay]}>
                <Text style={styles.dayText}>{index + 1}</Text>
                {dates.has(date) ? <View style={styles.dot} /> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  arrow: { color: colors.accentAlt, fontSize: 30, paddingHorizontal: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' }, weekday: { width: '14.2857%', textAlign: 'center', color: colors.textSecondary, marginBottom: 8 },
  day: { width: '14.2857%', height: 45, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }, selectedDay: { backgroundColor: colors.accent },
  dayText: { color: colors.textPrimary }, dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accentAlt, position: 'absolute', bottom: 3 },
});
