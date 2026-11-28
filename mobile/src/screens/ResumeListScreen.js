import React, { useCallback, useState } from 'react';
import { View, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { useFocusEffect } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import api from '../services/api';
import { Card } from '../components/Card';
import { colors, spacing, radius, typography } from '../theme/tokens';
import { emptyResumeContent } from '../templates/resumeData';

const TEMPLATE_LABEL = { modern: 'Modern', classic: 'Classic', minimal: 'Minimal' };

function buildResumeUploadForm(file) {
  const isPdf = file.name.toLowerCase().endsWith('.pdf');
  const form = new FormData();
  form.append('file', {
    uri: file.uri, name: file.name, type: file.mimeType || (isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), });
  return form;
}

export default function ResumeListScreen({ navigation }) {
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        setLoading(true);
        try {
          const { data } = await api.get('/resumes');
          const enriched = await Promise.all(data.map(async (resume) => {
            if (resume.aiScore !== undefined || resume.needsAnalysis !== undefined) return resume;
            try {
              const detail = await api.get(`/resumes/${resume.id}`);
              const content = detail.data.content || {};
              return {
                ...resume, needsAnalysis: Boolean(content.pendingAnalysisText && !content.aiReview), aiScore: content.aiReview?.score ?? null, sourceFileName: content.sourceFile?.name || null, recommendedRoles: content.aiReview?.recommendedRoles || [], jobSearchKeywords: content.aiReview?.jobSearchKeywords || [], skillsToDevelop: content.aiReview?.skillsToDevelop || [], };
            } catch { return resume; }
          }));
          setResumes(enriched);
        } finally {
          setLoading(false);
        }
      })();
    }, [])
  );

  async function createResume() {
    const { data } = await api.post('/resumes', {
      title: 'Untitled Resume', template: 'modern', content: emptyResumeContent, });
    navigation.navigate('Editor', { resumeId: data.id });
  }

  async function importResume(analyzeImmediately = true) {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], copyToCacheDirectory: true, });
    if (result.canceled) return;

    const file = result.assets[0];
    if (file.size && file.size > 10 * 1024 * 1024) {
      return Alert.alert('File too large', 'Choose a resume file smaller than 10 MB.');
    }

    setImporting(true);
    try {
      const { data } = await api.post(analyzeImmediately ? '/resumes/import' : '/resumes/upload', buildResumeUploadForm(file), {
        headers: { 'Content-Type': 'multipart/form-data' }, timeout: analyzeImmediately ? 120000 : 60000, });
      if (!analyzeImmediately) {
        const saved = { ...data.resume, title: file.name, sourceFileName: file.name };
        setResumes((prev) => [saved, ...prev]);
        Alert.alert('Resume saved', 'It is in Your Resumes. You can analyze it with AI whenever you are ready.', [
          { text: 'Analyze now', onPress: () => analyzeSaved(saved.id) }, { text: 'Later', style: 'cancel' }, ]);
        return;
      }
      const review = data.aiReview;
      setResumes((prev) => [{
        ...data.resume, title: data.resume.content?.sourceFile?.name || file.name, needsAnalysis: false, aiScore: review.score, sourceFileName: data.resume.content?.sourceFile?.name || file.name, recommendedRoles: review.recommendedRoles || [], jobSearchKeywords: review.jobSearchKeywords || [], skillsToDevelop: review.skillsToDevelop || [], }, ...prev]);
      const feedback = [
        review.scoreSummary, review.strengths.length ? `Strengths: ${review.strengths.slice(0, 2).join('; ')}` : null, review.improvements.length ? `Try next: ${review.improvements.slice(0, 2).join('; ')}` : null, review.recommendedRoles?.length ? `Suggested jobs: ${review.recommendedRoles.slice(0, 3).map((item) => item.title).join(', ')}` : null, ].filter(Boolean).join('\n\n');

      Alert.alert(`AI resume score: ${review.score}/100`, feedback, [
        { text: 'Fix with AI', onPress: () => fixImported(data.resume.id) }, ...(review.recommendedRoles?.length ? [{ text: 'Find matching jobs', onPress: () => navigation.getParent()?.navigate('Jobs', { searchQuery: review.recommendedRoles[0].title }) }] : []), { text: 'Open imported resume', onPress: () => navigation.navigate('Editor', { resumeId: data.resume.id }) }, ]);
    } catch (err) {
      // Older deployed backends may not have the deferred-upload endpoint yet.
      // Fall back to the established import route, which saves the resume and its AI review together.
      if (!analyzeImmediately && err.response?.status === 404) {
        try {
          const { data } = await api.post('/resumes/import', buildResumeUploadForm(file), {
            headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000, });
          const review = data.aiReview;
          setResumes((prev) => [{
            ...data.resume, title: file.name, needsAnalysis: false, aiScore: review.score, sourceFileName: data.resume.content?.sourceFile?.name || file.name, recommendedRoles: review.recommendedRoles || [], jobSearchKeywords: review.jobSearchKeywords || [], skillsToDevelop: review.skillsToDevelop || [], }, ...prev]);
          const roleText = review.recommendedRoles?.length ? ` Suggested jobs: ${review.recommendedRoles.slice(0, 3).map((item) => item.title).join(', ')}.` : '';
          Alert.alert('Resume saved with AI score', `Your resume is now in Your Resumes with a score of ${review.score}/100.${roleText} This server version analyzed it during upload.`);
          return;
        } catch (fallbackError) {
          Alert.alert('Could not save resume', fallbackError.response?.data?.error || 'Check your connection and try again.');
          return;
        }
      }
      Alert.alert('Could not import resume', err.response?.data?.error || 'Check your connection and try again.');
    } finally {
      setImporting(false);
    }
  }

  async function analyzeSaved(id) {
    setImporting(true);
    try {
      const { data } = await api.post(`/resumes/${id}/analyze`, null, { timeout: 120000 });
      const resume = {
        ...data.resume, needsAnalysis: false, aiScore: data.aiReview.score, sourceFileName: data.resume.content?.sourceFile?.name || null, recommendedRoles: data.aiReview.recommendedRoles || [], jobSearchKeywords: data.aiReview.jobSearchKeywords || [], skillsToDevelop: data.aiReview.skillsToDevelop || [], };
      setResumes((prev) => prev.map((item) => item.id === id ? resume : item));
      const review = data.aiReview;
      const feedback = [
        review.scoreSummary, review.strengths.length ? `Strengths: ${review.strengths.slice(0, 2).join('; ')}` : null, review.improvements.length ? `Try next: ${review.improvements.slice(0, 2).join('; ')}` : null, review.recommendedRoles?.length ? `Suggested jobs: ${review.recommendedRoles.slice(0, 3).map((item) => item.title).join(', ')}` : null, review.skillsToDevelop?.length ? `Skills to build: ${review.skillsToDevelop.slice(0, 3).join(', ')}` : null, ].filter(Boolean).join('\n\n');
      Alert.alert(`AI resume score: ${review.score}/100`, feedback, [
        ...(review.recommendedRoles?.length ? [{ text: 'Find matching jobs', onPress: () => navigation.getParent()?.navigate('Jobs', { searchQuery: review.recommendedRoles[0].title }) }] : []), { text: 'Fix with AI', onPress: () => fixImported(id) }, { text: 'Open resume', onPress: () => navigation.navigate('Editor', { resumeId: id }) }, ]);
    } catch (err) {
      Alert.alert('Could not analyze resume', err.response?.data?.error || 'Check your connection and try again.');
    } finally {
      setImporting(false);
    }
  }

  async function fixImported(id) {
    setImporting(true);
    try {
      const { data } = await api.post(`/resumes/${id}/ai-fix`, null, { timeout: 120000 });
      setResumes((prev) => [data.resume, ...prev]);
      Alert.alert('Resume improved', 'Saved as a new copy. Your original is unchanged.', [
        { text: 'Open', onPress: () => navigation.navigate('Editor', { resumeId: data.resume.id }) }, { text: 'Close', style: 'cancel' }, ]);
    } catch (err) {
      Alert.alert('Could not improve resume', err.response?.data?.error || 'Check your connection and try again.');
    } finally {
      setImporting(false);
    }
  }

  async function removeResume(id) {
    Alert.alert('Delete resume', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' }, {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await api.delete(`/resumes/${id}`);
          setResumes((prev) => prev.filter((r) => r.id !== id));
        }, }, ]);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={typography.h1}>Your Resumes</Text>
        <Text style={[typography.caption, { marginTop: 4 }]}>
          {resumes.length} resume{resumes.length === 1 ? '' : 's'}
        </Text>
      </View>

      <TouchableOpacity style={styles.importButton} onPress={() => importResume(true)} disabled={importing}>
        {importing ? <ActivityIndicator color={colors.accentAlt} /> : <Text style={styles.importText}>↑  Upload & analyze with AI</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={styles.saveLaterButton} onPress={() => importResume(false)} disabled={importing}>
        <Text style={styles.saveLaterText}>Upload and save for analysis later</Text>
      </TouchableOpacity>
      <Text style={[typography.caption, styles.importNote]}>
        PDF and DOCX files up to 10 MB. Save the resume to your library now, then analyze it with AI whenever you’re ready.
      </Text>

      <FlatList
        data={resumes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100 }}
        ListEmptyComponent={
          !loading && (
            <Card style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
              <Text style={typography.h3}>No resumes yet</Text>
              <Text style={[typography.caption, { marginTop: 6, textAlign: 'center' }]}>
                Tap "New Resume" below to build your first one with AI assistance.
              </Text>
            </Card>
          )
        }
        renderItem={({ item }) => (
          <Card style={styles.row}>
            <View style={{ flex: 1 }}>
              <TouchableOpacity onPress={() => item.needsAnalysis ? analyzeSaved(item.id) : navigation.navigate('Editor', { resumeId: item.id })}>
                <Text style={typography.h3}>{item.sourceFileName || item.title}</Text>
                <Text style={[typography.caption, { marginTop: 4 }]}>
                  {item.needsAnalysis
                    ? `Saved upload${item.sourceFileName ? ` · ${item.sourceFileName}` : ''} · AI analysis pending`
                    : `${TEMPLATE_LABEL[item.template] || item.template} · ${item.aiScore != null ? `AI score ${item.aiScore}/100 · ` : ''}Edited ${new Date(item.updatedAt).toLocaleDateString()}`}
                </Text>
                {item.recommendedRoles?.length ? (
                  <>
                    <Text style={[typography.caption, styles.recommendations]}>Suggested jobs: {item.recommendedRoles.slice(0, 3).map((suggestion) => suggestion.title).join(' · ')}</Text>
                    {item.jobSearchKeywords?.length ? <Text style={[typography.caption, styles.recommendations]}>Search terms: {item.jobSearchKeywords.slice(0, 4).join(' · ')}</Text> : null}
                    {item.skillsToDevelop?.length ? <Text style={[typography.caption, styles.recommendations]}>Skills to build: {item.skillsToDevelop.slice(0, 3).join(' · ')}</Text> : null}
                    <TouchableOpacity style={styles.analyzeButton} onPress={() => navigation.getParent()?.navigate('Jobs', { searchQuery: item.recommendedRoles[0].title })}>
                      <Text style={styles.analyzeText}>Find matching jobs</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </TouchableOpacity>
              {item.needsAnalysis || item.sourceFileName ? (
                <TouchableOpacity style={styles.analyzeButton} onPress={() => analyzeSaved(item.id)} disabled={importing}>
                  <Text style={styles.analyzeText}>{item.needsAnalysis ? 'Analyze with AI' : 'Analyze again with AI'}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity onPress={() => removeResume(item.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.deleteText}>Delete</Text>
            </TouchableOpacity>
          </Card>
        )}
      />

      <TouchableOpacity style={styles.fab} onPress={createResume}>
        <Text style={styles.fabText}>+ New Resume</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, header: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg }, row: { flexDirection: 'row', alignItems: 'center' }, importButton: {
    marginHorizontal: spacing.lg, marginTop: spacing.md, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.accentAlt, backgroundColor: colors.surface, }, importText: { color: colors.accentAlt, textAlign: 'center', fontWeight: '700' }, saveLaterButton: { marginHorizontal: spacing.lg, marginTop: spacing.sm, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface }, saveLaterText: { color: colors.textPrimary, textAlign: 'center', fontWeight: '600' }, analyzeButton: { alignSelf: 'flex-start', marginTop: spacing.sm, paddingVertical: 7, paddingHorizontal: 11, borderRadius: radius.sm, backgroundColor: colors.accent }, analyzeText: { color: colors.white, fontWeight: '700', fontSize: 12 }, recommendations: { marginTop: spacing.sm, color: colors.textSecondary }, importNote: { marginHorizontal: spacing.lg, marginTop: 6 }, deleteText: { color: colors.danger, fontWeight: '600', fontSize: 13 }, fab: {
    position: 'absolute', bottom: spacing.lg, left: spacing.lg, right: spacing.lg, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: 16, }, fabText: { color: colors.white, textAlign: 'center', fontWeight: '700', fontSize: 15 },
});
