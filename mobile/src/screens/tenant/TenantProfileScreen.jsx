import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDate, formatINR } from '../../lib/format';
import { Badge, Button, Card } from '../../components/UI';

export default function TenantProfileScreen({ navigation }) {
  const { user, tenantProfile, expoPushToken, refreshProfile, logout } = useAuth();
  const { colors, preference, setPreference } = useTheme();

  const uploadDoc = async (docType, label) => {
    if (!tenantProfile?._id) return;
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];

      const fd = new FormData();
      fd.append('file', {
        uri: asset.uri,
        name: asset.name || `${docType}.pdf`,
        type: asset.mimeType || 'application/pdf',
      });

      const res = await api.upload(`/api/tenants/${tenantProfile._id}/documents/${docType}`, fd);
      Alert.alert('Uploaded', `${label} uploaded successfully.`);
      await refreshProfile();
      return res;
    } catch (err) {
      Alert.alert('Upload Failed', err.message);
    }
    return null;
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Card>
        <Text style={[styles.name, { color: colors.text }]}>{user?.name}</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>{user?.email} · {user?.phone || 'No phone'}</Text>
        {tenantProfile ? (
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            <Badge label={`${tenantProfile.building?.name} · Unit ${tenantProfile.room?.roomNumber}`} tone="accent" />
            <Badge status={tenantProfile.status} />
          </View>
        ) : null}
        <Text style={[styles.sub, { color: colors.textMuted, fontSize: 11.5 }]}>
          Push Alerts: {expoPushToken ? 'Enabled ✓' : 'Simulator / Permission Pending'}
        </Text>
      </Card>

      {tenantProfile ? (
        <Card>
          <Text style={[styles.section, { color: colors.text }]}>Tenancy Summary</Text>
          <View style={styles.row}><Text style={{ color: colors.textSecondary }}>Move-In</Text><Text style={{ color: colors.text, fontWeight: '600' }}>{formatDate(tenantProfile.moveInDate)}</Text></View>
          <View style={styles.row}><Text style={{ color: colors.textSecondary }}>Monthly Rent</Text><Text style={{ color: colors.text, fontWeight: '600' }}>{formatINR(tenantProfile.rentAmount)}</Text></View>
          <View style={styles.row}><Text style={{ color: colors.textSecondary }}>Security Deposit</Text><Text style={{ color: colors.text, fontWeight: '600' }}>{formatINR(tenantProfile.securityDeposit)}</Text></View>
          <View style={styles.row}><Text style={{ color: colors.textSecondary }}>Police Verification</Text><Badge status={tenantProfile.documents?.policeVerification?.status || 'Pending'} /></View>
        </Card>
      ) : null}

      {tenantProfile ? (
        <Card>
          <Text style={[styles.section, { color: colors.text }]}>Document Vault</Text>
          {[
            { key: 'rentAgreement', label: 'Rent Agreement' },
            { key: 'idProof', label: 'ID Proof' },
            { key: 'policeVerification', label: 'Police Verification' },
          ].map((doc) => (
            <View key={doc.key} style={styles.row}>
              <View>
                <Text style={{ color: colors.text, fontWeight: '600' }}>{doc.label}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                  {tenantProfile.documents?.[doc.key]?.url ? 'Uploaded ✓' : 'Pending upload'}
                </Text>
              </View>
              <Button title="Upload" size="sm" variant="secondary" onPress={() => uploadDoc(doc.key, doc.label)} />
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Text style={[styles.section, { color: colors.text }]}>Quick Links</Text>
        <Button title="Building Notice Board" variant="secondary" icon="megaphone-outline" onPress={() => navigation.navigate('Notices')} />
        <Button title="Notification Center" variant="secondary" icon="notifications-outline" onPress={() => navigation.navigate('Notifications')} />
      </Card>

      <Card>
        <Text style={[styles.section, { color: colors.text }]}>Appearance</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['system', 'light', 'dark'].map((mode) => (
            <Button
              key={mode}
              title={mode[0].toUpperCase() + mode.slice(1)}
              size="sm"
              variant={preference === mode ? 'primary' : 'secondary'}
              onPress={() => setPreference(mode)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
      </Card>

      <Button title="Sign Out" variant="danger" icon="log-out-outline" onPress={logout} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 20, fontWeight: '800' },
  sub: { fontSize: 13 },
  section: { fontSize: 14.5, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
});
