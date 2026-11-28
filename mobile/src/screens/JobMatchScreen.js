import React, { useCallback, useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LocalizedText as Text } from '../context/LanguageContext';
import api from '../services/api';
import { Card, SectionHeader } from '../components/Card';
import LabeledInput from '../components/LabeledInput';
import { colors, spacing, radius, typography } from '../theme/tokens';

export default function JobMatchScreen() {
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [result, setResult] = useState(null);
  const [coverLetter, setCoverLetter] = useState(null);
  const [scoring, setScoring] = useState(false);
  const [writingLetter, setWritingLetter] = useState(false);
  const [tailoredSummary, setTailoredSummary] = useState(null);
  const [tailoring, setTailoring] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    api.get('/resumes').then(({ data }) => {
      if (!active) return;
      setResumes(data);
      setSelectedResumeId((selected) => data.some((resume) => resume.id === selected) ? selected : data[0]?.id || null);
      setResult(null);
      setCoverLetter(null);
      setTailoredSummary(null);
    }).catch((error) => {
      if (active) Alert.alert('Could not load resumes', error.response?.data?.error || 'Check your connection and try again.');
    });
    return () => { active = false; };
  }, []));

  async function handleScore() {
    if (!selectedResumeId) return Alert.alert('Create a resume first');
    if (!jobDescription.trim()) return Alert.alert('Paste a job description first');
    if (resumes.find((resume) => resume.id === selectedResumeId)?.needsAnalysis) {
      return Alert.alert('Analyze your resume first', 'Open Your Resumes and analyze this upload before checking its match.');
    }
    setScoring(true);
    setResult(null);
    setCoverLetter(null);
    setTailoredSummary(null);
    try {
      const { data } = await api.post('/jobmatch/score', { resumeId: selectedResumeId, jobDescription }, { timeout: 120000 });
      setResult(data);
    } catch (err) {
      Alert.alert('Could not score this match', err.response?.data?.error || 'Check your connection and try again.');
    } finally {
      setScoring(false);
    }
  }

  async function handleCoverLetter() {
    setWritingLetter(true);
    try {
      const { data } = await api.post('/jobmatch/cover-letter', {
        resumeId: selectedResumeId, jobDescription, companyName, }, { timeout: 120000 });
      setCoverLetter(data.letter);
    } catch (err) {
      Alert.alert('Could not generate a cover letter', err.response?.data?.error || 'Check your connection and try again.');
    } finally {
      setWritingLetter(false);
    }
  }

  async function handleTailorResume() {
    if (!selectedResumeId || !jobDescription.trim()) {
      return Alert.alert('Select a resume and paste a job description');
    }
    setTailoring(true);
    setTailoredSummary(null);
    try {
      const resume = await api.get(`/resumes/${selectedResumeId}`);
      const content = resume.data.content;
      const experienceText = (content.experience || [])
        .map((item) => `${item.jobTitle} at ${item.company}: ${(item.bullets || []).join('. ')}`)
        .join('\n');
      const { data } = await api.post('/ai/tailor-to-job', {
        resumeSummary: content.summary || '', experienceText, jobDescription, }, { timeout: 120000 });
      setTailoredSummary(data.summary);
    } catch (error) {
      Alert.alert('Could not tailor resume', error.response?.data?.error || 'Check your connection and try again.');
    } finally {
      setTailoring(false);
    }
  }

  function clearResults() {
    setResult(null);
    setCoverLetter(null);
    setTailoredSummary(null);
  }

  const busy = scoring || writingLetter || tailoring;
  const scoreColor = result ? (result.matchScore >= 70 ? colors.success : result.matchScore >= 40 ? '#F59E0B' : colors.danger) : colors.accent;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
      <SectionHeader title="Get Interview Calls" subtitle="See how well your resume matches a job — and fix what's missing" />

      <Card>
        <Text style={[typography.label, { marginBottom: 8 }]}>SELECT RESUME</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }}>
          {resumes.map((r) => (
            <TouchableOpacity
              key={r.id}
              onPress={() => { setSelectedResumeId(r.id); clearResults(); }}
              disabled={busy}
              style={[styles.resumeChip, selectedResumeId === r.id && styles.resumeChipActive]}
            >
              <Text style={[styles.resumeChipText, selectedResumeId === r.id && styles.resumeChipTextActive]}>{r.title}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {resumes.length === 0 && <Text style={typography.caption}>Create a resume first from the home screen.</Text>}

        <LabeledInput label="Company name (optional)" value={companyName} editable={!busy} onChangeText={(value) => { setCompanyName(value); clearResults(); }} />
        <LabeledInput
          label="Job description"
          multiline
          placeholder="Paste the full job posting here"
          value={jobDescription}
          editable={!busy}
          onChangeText={(value) => { setJobDescription(value); clearResults(); }}
        />
        <TouchableOpacity style={styles.actionBtn} onPress={handleScore} disabled={busy}>
          {scoring ? <ActivityIndicator color={colors.white} /> : <Text style={styles.actionBtnText}>Check My Match Score</Text>}
        </TouchableOpacity>
      </Card>

      {result && (
        <Card>
          <View style={styles.scoreRow}>
            <Text style={[styles.scoreNumber, { color: scoreColor }]}>{result.matchScore}</Text>
            <Text style={typography.caption}>/ 100 estimated match</Text>
          </View>

          {result.matchingKeywords?.length > 0 && (
            <View style={{ marginBottom: spacing.md }}>
              <Text style={[typography.label, { marginBottom: 6 }]}>MATCHING</Text>
              <Text style={typography.body}>{result.matchingKeywords.join(', ')}</Text>
            </View>
          )}

          {result.missingKeywords?.length > 0 && (
            <View style={{ marginBottom: spacing.md }}>
              <Text style={[typography.label, { marginBottom: 6, color: colors.danger }]}>MISSING</Text>
              <Text style={typography.body}>{result.missingKeywords.join(', ')}</Text>
            </View>
          )}

          {result.suggestions?.length > 0 && (
            <View>
              <Text style={[typography.label, { marginBottom: 6 }]}>SUGGESTIONS</Text>
              {result.suggestions.map((s, i) => (
                <Text key={i} style={[typography.body, { marginBottom: 6 }]}>
                  • {s}
                </Text>
              ))}
            </View>
          )}

          <TouchableOpacity style={[styles.actionBtn, { marginTop: spacing.md }]} onPress={handleCoverLetter} disabled={busy}>
            {writingLetter ? <ActivityIndicator color={colors.white} /> : <Text style={styles.actionBtnText}>Generate Tailored Cover Letter</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { marginTop: spacing.sm }]} onPress={handleTailorResume} disabled={busy}>
            {tailoring ? <ActivityIndicator color={colors.white} /> : <Text style={styles.actionBtnText}>Rewrite Resume Summary for This Job</Text>}
          </TouchableOpacity>
        </Card>
      )}

      {tailoredSummary && (
        <Card>
          <SectionHeader title="Tailored Resume Summary" />
          <Text style={[typography.body, { lineHeight: 21 }]}>{tailoredSummary}</Text>
        </Card>
      )}

      {coverLetter && (
        <Card>
          <SectionHeader title="Cover Letter" />
          <Text style={[typography.body, { lineHeight: 21 }]}>{coverLetter}</Text>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, resumeChip: {
    paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, }, resumeChipActive: { backgroundColor: colors.accent, borderColor: colors.accent }, resumeChipText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' }, resumeChipTextActive: { color: colors.white }, actionBtn: { backgroundColor: colors.accent, borderRadius: radius.md, padding: 14, marginTop: spacing.sm }, actionBtnText: { color: colors.white, textAlign: 'center', fontWeight: '700' }, scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: spacing.md }, scoreNumber: { fontSize: 42, fontWeight: '800' },
});
