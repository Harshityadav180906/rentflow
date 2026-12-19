import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../../lib/api';
import { useTheme } from '../../context/ThemeContext';
import { formatDateTime } from '../../lib/format';
import { Badge, Button, Card, EmptyView, Input, LoadingView } from '../../components/UI';

const CATEGORIES = ['Plumbing', 'Electrical', 'Wi-Fi', 'Other'];

export default function TenantTicketsScreen() {
  const { colors } = useTheme();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState('Plumbing');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get('/api/tickets', { limit: 40 });
      setTickets(res.data || []);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const addPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to attach images.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (!res.canceled && res.assets?.[0]) {
      setPhotos((prev) => [...prev.slice(0, 4), res.assets[0]]);
    }
  };

  const submitTicket = async () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert('Required', 'Please describe the maintenance issue.');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('priority', 'Medium');
      fd.append('title', title.trim());
      fd.append('description', description.trim());
      photos.forEach((p, idx) => {
        fd.append('photos', {
          uri: p.uri,
          name: p.fileName || `issue-${Date.now()}-${idx}.jpg`,
          type: p.mimeType || 'image/jpeg',
        });
      });

      const res = await api.upload('/api/tickets', fd);
      Alert.alert('Raised', res.message);
      setTitle('');
      setDescription('');
      setPhotos([]);
      setModalOpen(false);
      load(true);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading && !refreshing) return <LoadingView label="Loading tickets..." />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.topAction}>
        <Button title="Raise Maintenance Ticket" icon="add-circle-outline" onPress={() => setModalOpen(true)} />
      </View>

      <FlatList
        data={tickets}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
        ListEmptyComponent={
          <EmptyView
            icon="construct-outline"
            title="No complaints raised"
            subtitle="Report plumbing, electrical, or Wi-Fi issues with photos."
          />
        }
        renderItem={({ item }) => (
          <Card>
            <View style={styles.row}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Badge label={item.category} tone="neutral" />
                <Badge status={item.priority} />
              </View>
              <Badge status={item.status} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
            <Text style={[styles.desc, { color: colors.textSecondary }]}>{item.description}</Text>
            {item.resolutionNote || item.adminNotes ? (
              <View style={[styles.noteBox, { backgroundColor: colors.infoSoft }]}>
                <Text style={{ color: colors.infoText, fontSize: 12.5 }}>
                  Update: {item.resolutionNote || item.adminNotes}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {item.ticketNumber} · {formatDateTime(item.createdAt)}
            </Text>
          </Card>
        )}
      />

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>New Maintenance Ticket</Text>
            <View style={styles.catRow}>
              {CATEGORIES.map((c) => (
                <Button
                  key={c}
                  title={c}
                  size="sm"
                  variant={category === c ? 'primary' : 'secondary'}
                  onPress={() => setCategory(c)}
                  style={{ paddingHorizontal: 10 }}
                />
              ))}
            </View>
            <Input label="Issue Title" placeholder="e.g. Fan regulator broken" value={title} onChangeText={setTitle} />
            <Input label="Description" multiline placeholder="Details & preferred time..." value={description} onChangeText={setDescription} />
            <Button title={`Add Photo (${photos.length}/5)`} size="sm" variant="secondary" icon="camera-outline" onPress={addPhoto} />
            {photos.length > 0 ? (
              <View style={styles.photoRow}>
                {photos.map((p, i) => (
                  <Image key={i} source={{ uri: p.uri }} style={styles.thumb} />
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <Button title="Cancel" variant="secondary" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <Button title="Submit" onPress={submitTicket} loading={saving} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  topAction: { paddingHorizontal: 16, paddingTop: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15.5, fontWeight: '700' },
  desc: { fontSize: 13.5, lineHeight: 19 },
  noteBox: { padding: 10, borderRadius: 10 },
  meta: { fontSize: 11.5 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '800' },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  photoRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  thumb: { width: 52, height: 52, borderRadius: 8 },
});
