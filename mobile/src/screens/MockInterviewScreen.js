import React, { useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import api from '../services/api';
import { Card, SectionHeader } from '../components/Card';
import LabeledInput from '../components/LabeledInput';
import { colors, radius, spacing, typography } from '../theme/tokens';

const JOB_OPTIONS = {
  Private: {
    organizations: ['Cognizant', 'Wipro', 'TCS', 'Infosys', 'Accenture', 'HCLTech', 'Capgemini', 'Amazon', 'Microsoft', 'Google', 'IBM', 'Deloitte', 'Tech Mahindra', 'Oracle'],
    roles: ['Java Developer', 'Full Stack Developer', 'Data Analyst', 'QA Engineer', 'DevOps Engineer'],
  },
  Banking: {
    organizations: ['SBI', 'RBI', 'IBPS', 'Bank of Baroda', 'Punjab National Bank', 'HDFC Bank', 'ICICI Bank', 'Axis Bank'],
    roles: ['Probationary Officer', 'Clerk', 'Specialist Officer', 'Relationship Manager', 'Bank Manager'],
  },
  Government: {
    organizations: ['UPSC', 'SSC', 'Indian Railways', 'State PSC', 'Defence', 'Public Sector Undertaking'],
    roles: ['Civil Services', 'SSC CGL', 'Railway Officer', 'Administrative Officer', 'Government Engineer'],
  },
};

function interviewError(error) {
  if (error.response?.status === 404) return 'The server does not support mock interviews yet. Update the backend and try again.';
  if (error.code === 'ECONNABORTED') return 'The interview request timed out. Please try again.';
  return error.response?.data?.error || 'Check your connection and try again.';
}

export default function MockInterviewScreen() {
  const [role, setRole] = useState('');
  const [jobCategory, setJobCategory] = useState('Private');
  const [company, setCompany] = useState('Cognizant');
  const [round, setRound] = useState('HR');
  const [language, setLanguage] = useState('en');
  const [question, setQuestion] = useState(null);
  const [interviewContext, setInterviewContext] = useState(null);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  async function start() {
    if (!role.trim()) return Alert.alert('Enter a target role');
    const context = { role: role.trim(), company: company.trim(), round: round.trim(), language, jobCategory };
    setLoading(true);
    setQuestion(null);
    setInterviewContext(null);
    setAnswer('');
    setFeedback(null);
    try {
      const { data } = await api.post('/interview/mock/start', context, { timeout: 120000 });
      setInterviewContext(context);
      setQuestion(data);
    } catch (error) {
      Alert.alert('Could not start interview', interviewError(error));
    } finally {
      setLoading(false);
    }
  }

  async function evaluate() {
    if (!answer.trim()) return Alert.alert('Write your answer first');
    setLoading(true);
    try {
      const { data } = await api.post('/interview/mock/answer', {
        ...interviewContext, question: question.question, answer: answer.trim(), }, { timeout: 120000 });
      setFeedback(data);
    } catch (error) {
      Alert.alert('Could not evaluate answer', interviewError(error));
    } finally {
      setLoading(false);
    }
  }

  async function startRecording() {
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) return Alert.alert('Microphone permission needed', 'Allow microphone access to record your practice answer.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      Alert.alert('Could not start recording', 'Check microphone access and try again.');
    }
  }

  async function stopAndTranscribe() {
    setLoading(true);
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) throw new Error('Recording was empty');
      const form = new FormData();
      if (Platform.OS === 'web') {
        const blob = await (await fetch(uri)).blob();
        form.append('audio', blob, 'answer.webm');
      } else {
        form.append('audio', { uri, name: 'answer.m4a', type: 'audio/mp4' });
      }
      form.append('language', interviewContext.language);
      const { data } = await api.post('/interview/mock/transcribe', form, {
        headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000, });
      setAnswer(data.transcript || '');
      if (!data.transcript) Alert.alert('No speech detected', 'Try recording again or type your answer.');
    } catch (error) {
      Alert.alert('Transcription failed', error.response?.data?.error || 'Check your connection and try again.');
    } finally { setLoading(false); }
  }

  async function askFollowUp() {
    setLoading(true);
    try {
      const { data } = await api.post('/interview/mock/follow-up', {
        ...interviewContext, question: question.question, answer: answer.trim(), }, { timeout: 120000 });
      setQuestion(data);
      setAnswer('');
      setFeedback(null);
    } catch (error) {
      Alert.alert('Could not get a follow-up', interviewError(error));
    } finally { setLoading(false); }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionHeader title="AI Mock Interview" subtitle="Practice interviews for private, bank and government jobs." />

      <Card>
        <Text style={[typography.label, { marginBottom: 8 }]}>JOB CATEGORY</Text>
        <View style={styles.row}>
          {Object.keys(JOB_OPTIONS).map((category) => (
            <TouchableOpacity key={category} style={[styles.companyChoice, jobCategory === category && styles.choiceActive]} onPress={() => { if (category !== jobCategory) { setJobCategory(category); setCompany(''); } }} accessibilityRole="button" accessibilityState={{ selected: jobCategory === category }}>
              <Text style={[styles.choiceText, jobCategory === category && styles.choiceTextActive]}>{category}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[typography.label, { marginBottom: 8 }]}>SUGGESTED ROLES</Text>
        <View style={styles.row}>
          {JOB_OPTIONS[jobCategory].roles.map((name) => (
            <TouchableOpacity key={name} style={[styles.companyChoice, role === name && styles.choiceActive]} onPress={() => setRole(name)} accessibilityRole="button" accessibilityState={{ selected: role === name }}>
              <Text style={[styles.choiceText, role === name && styles.choiceTextActive]}>{name}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <LabeledInput label="Target role" value={role} onChangeText={setRole} placeholder="Enter a role or choose one above" />
        <Text style={[typography.label, { marginBottom: 8 }]}>TARGET ORGANIZATION OR EXAM BODY</Text>
        <View style={styles.row}>
          {JOB_OPTIONS[jobCategory].organizations.map((name) => (
            <TouchableOpacity key={name} style={[styles.companyChoice, company === name && styles.choiceActive]} onPress={() => setCompany(name)} accessibilityRole="button" accessibilityState={{ selected: company === name }}>
              <Text style={[styles.choiceText, company === name && styles.choiceTextActive]}>{name}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <LabeledInput label="Organization or exam body (optional)" value={company} onChangeText={setCompany} placeholder="Choose above or enter another" />
        <LabeledInput label="Interview round" value={round} onChangeText={setRound} placeholder="HR, Technical or Bank" />
        <Text style={[typography.label, { marginBottom: 8 }]}>LANGUAGE</Text>
        <View style={styles.row}>
          {[['en', 'English'], ['hi', 'Hindi']].map(([value, label]) => (
            <TouchableOpacity
              key={value}
              style={[styles.choice, language === value && styles.choiceActive]}
              onPress={() => setLanguage(value)}
            >
              <Text style={[styles.choiceText, language === value && styles.choiceTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.primary} onPress={start} disabled={loading}>
          {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Start mock round</Text>}
        </TouchableOpacity>
      </Card>

      {question && (
        <Card>
          <Text style={typography.label}>INTERVIEW QUESTION</Text>
          <Text style={[typography.caption, { marginTop: 8 }]}>{interviewContext.role}{interviewContext.company ? ` · ${interviewContext.company}` : ''}</Text>
          <Text style={[typography.h3, { marginTop: 8 }]}>{question.question}</Text>
          {question.tip ? <Text style={[typography.caption, { marginTop: 8 }]}>Tip: {question.tip}</Text> : null}
          <LabeledInput label="Your answer" multiline value={answer} onChangeText={setAnswer} placeholder="Answer in your own words..." />
          <View style={styles.row}>
            {recorderState.isRecording ? (
              <TouchableOpacity style={[styles.secondary, styles.stopRecording]} onPress={stopAndTranscribe} disabled={loading}>
                <Text style={styles.secondaryText}>Stop & transcribe</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.secondary} onPress={startRecording} disabled={loading}>
                <Text style={styles.secondaryText}>🎙 Record spoken answer</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={[typography.caption, { marginTop: 2 }]}>Your recording is sent to the backend for transcription. Review or edit the transcript before asking for feedback.</Text>
          <TouchableOpacity style={styles.primary} onPress={evaluate} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Get AI feedback</Text>}
          </TouchableOpacity>
        </Card>
      )}

      {feedback && (
        <Card>
          <Text style={styles.score}>{feedback.score}/100</Text>
          {feedback.feedback?.map((item, index) => (
            <Text key={`${index}-${item}`} style={[typography.body, styles.feedback]}>• {item}</Text>
          ))}
          {feedback.strongerAnswer ? (
            <View style={styles.stronger}>
              <Text style={typography.label}>STRONGER ANSWER</Text>
              <Text style={[typography.body, { marginTop: 8 }]}>{feedback.strongerAnswer}</Text>
            </View>
          ) : null}
          {feedback.confidenceTip ? <Text style={[typography.caption, { marginTop: spacing.md }]}>Confidence: {feedback.confidenceTip}</Text> : null}
          <TouchableOpacity style={styles.primary} onPress={askFollowUp} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Ask a follow-up question</Text>}
          </TouchableOpacity>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }, choice: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8 }, companyChoice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 11 }, choiceActive: { backgroundColor: colors.accent, borderColor: colors.accent }, choiceText: { color: colors.textSecondary, textAlign: 'center', fontWeight: '700' }, choiceTextActive: { color: colors.white }, primary: { backgroundColor: colors.accent, borderRadius: radius.md, padding: 14, marginTop: spacing.sm }, primaryText: { color: colors.white, textAlign: 'center', fontWeight: '700' }, secondary: { flex: 1, borderWidth: 1, borderColor: colors.accentAlt, borderRadius: radius.md, padding: 13, marginTop: spacing.sm }, stopRecording: { borderColor: colors.danger }, secondaryText: { color: colors.accentAlt, textAlign: 'center', fontWeight: '700' }, score: { color: colors.accentAlt, fontSize: 46, fontWeight: '800', textAlign: 'center' }, feedback: { marginTop: 7 }, stronger: { marginTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
});
