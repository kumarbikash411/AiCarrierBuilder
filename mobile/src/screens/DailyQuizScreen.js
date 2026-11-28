import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { Card, SectionHeader } from '../components/Card';
import { colors, radius, spacing, typography } from '../theme/tokens';

export default function DailyQuizScreen() {
  const [language, setLanguage] = useState('en');
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(false);
  const [score, setScore] = useState(null);
  const [streak, setStreak] = useState(0);

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem('dailyQuizStreak').then((value) => setStreak(Number(value || 0)));
  }, []));

  async function generate() {
    setLoading(true);
    setQuestions([]);
    setAnswers({});
    setScore(null);
    try {
      const { data } = await api.post('/quiz/daily', { language });
      setQuestions(data.questions || []);
    } catch (error) {
      Alert.alert('Could not load quiz', error.response?.data?.error || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function choose(questionIndex, optionIndex) {
    setAnswers((current) => ({ ...current, [questionIndex]: optionIndex }));
  }

  async function submit() {
    if (Object.keys(answers).length !== questions.length) {
      return Alert.alert('Complete the quiz', 'Choose an answer for every question.');
    }
    const correct = questions.reduce(
      (total, question, index) => total + (answers[index] === question.answer ? 1 : 0), 0
    );
    setScore(correct);
    const nextStreak = streak + 1;
    setStreak(nextStreak);
    await AsyncStorage.setItem('dailyQuizStreak', String(nextStreak));
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionHeader title="Daily Quiz" subtitle={`Current streak: ${streak} day${streak === 1 ? '' : 's'}`} />

      <Card>
        <Text style={[typography.label, { marginBottom: 8 }]}>LANGUAGE</Text>
        <View style={styles.languageRow}>
          {[['en', 'English'], ['hi', 'Hindi']].map(([value, label]) => (
            <TouchableOpacity
              key={value}
              style={[styles.languageButton, language === value && styles.languageButtonActive]}
              onPress={() => setLanguage(value)}
            >
              <Text style={[styles.languageText, language === value && styles.languageTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.generateButton} onPress={generate} disabled={loading}>
          {loading
            ? <ActivityIndicator color={colors.white} />
            : <Text style={styles.generateText}>Generate today's 5 questions</Text>}
        </TouchableOpacity>
      </Card>

      {score !== null && (
        <Card>
          <Text style={styles.result}>{score}/{questions.length}</Text>
          <Text style={[typography.caption, { textAlign: 'center' }]}>Streak updated</Text>
        </Card>
      )}

      {questions.map((question, questionIndex) => (
        <Card key={question.id || questionIndex}>
          <Text style={styles.topic}>{question.topic}</Text>
          <Text style={[typography.h3, { marginBottom: spacing.sm }]}>{questionIndex + 1}. {question.question}</Text>
          {question.options.map((option, optionIndex) => {
            const selected = answers[questionIndex] === optionIndex;
            const isCorrect = score !== null && optionIndex === question.answer;
            const isWrong = score !== null && selected && optionIndex !== question.answer;
            return (
              <TouchableOpacity
                key={option}
                style={[styles.option, selected && styles.optionSelected, isCorrect && styles.optionCorrect, isWrong && styles.optionWrong]}
                onPress={() => score === null && choose(questionIndex, optionIndex)}
              >
                <Text style={[styles.optionText, (isCorrect || isWrong) && styles.optionTextChecked]}>{option}</Text>
              </TouchableOpacity>
            );
          })}
          {score !== null && (
            <Text style={[typography.caption, { marginTop: spacing.sm }]}>
              {question.explanation}
            </Text>
          )}
        </Card>
      ))}

      {questions.length > 0 && score === null && (
        <TouchableOpacity style={styles.submitButton} onPress={submit}>
          <Text style={styles.submitText}>Submit answers</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 }, languageRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.sm }, languageButton: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8 }, languageButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent }, languageText: { textAlign: 'center', color: colors.textSecondary, fontWeight: '700' }, languageTextActive: { color: colors.white }, generateButton: { backgroundColor: colors.accent, borderRadius: radius.md, padding: 14, marginTop: spacing.sm }, generateText: { color: colors.white, textAlign: 'center', fontWeight: '700' }, topic: { color: colors.accentAlt, fontSize: 11, fontWeight: '800', marginBottom: 6, textTransform: 'uppercase' }, option: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: 11, marginTop: 7 }, optionSelected: { borderColor: colors.accentAlt, backgroundColor: `${colors.accentAlt}15` }, optionCorrect: { borderColor: colors.success, backgroundColor: `${colors.success}18` }, optionWrong: { borderColor: colors.danger, backgroundColor: `${colors.danger}18` }, optionText: { color: colors.textPrimary }, optionTextChecked: { fontWeight: '700' }, result: { color: colors.accentAlt, fontSize: 46, fontWeight: '800', textAlign: 'center' }, submitButton: { backgroundColor: colors.accent, borderRadius: radius.md, padding: 15 }, submitText: { color: colors.white, textAlign: 'center', fontWeight: '700' },
});
