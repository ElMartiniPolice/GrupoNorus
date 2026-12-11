import React, { useCallback, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { roomService } from '../../services/roomService';
import { Badge, Button, Card, EmptyState, ErrorBanner, Loading, Screen, SuccessToast } from '../../components/ui';
import { colors, fonts, radius, spacing } from '../../theme';
import { resolveMediaUrl } from '../../utils/media';

function fechaHora(value) {
  if (!value) return '—';
  const fecha = new Date(value);
  return Number.isNaN(fecha.getTime()) ? '—' : fecha.toLocaleString('es-CL');
}

export default function ValidacionesHabitacionesScreen() {
  const [solicitudes, setSolicitudes] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [mensaje, setMensaje] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await roomService.solicitudesValidacion();
      setSolicitudes(Array.isArray(data) ? data : []);
      setError('');
    } catch (e) {
      setError(e.response?.data?.detail || 'No se pudieron cargar las solicitudes pendientes.');
      setSolicitudes([]);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const resolver = async (solicitud, aprobar) => {
    const habitacion = solicitud.habitacion;
    if (!habitacion?.id) return;
    setBusyId(solicitud.id);
    setError('');
    setMensaje('');
    try {
      if (aprobar) await roomService.validarDisponible(habitacion.id);
      else await roomService.rechazarDisponible(habitacion.id);
      setSolicitudes((current) => current.filter((item) => item.id !== solicitud.id));
      setMensaje(aprobar
        ? `Habitación ${habitacion.numero} aprobada y disponible.`
        : `Solicitud de habitación ${habitacion.numero} rechazada. Sigue en limpieza.`);
    } catch (e) {
      setError(e.response?.data?.detail || 'No se pudo resolver la solicitud.');
    } finally {
      setBusyId(null);
    }
  };

  if (solicitudes === null) return <Loading label="Cargando solicitudes…" />;

  return (
    <Screen>
      <View style={styles.pageHeading}>
        <Text style={styles.pageTitle}>Validaciones de habitaciones</Text>
        <Text style={styles.pageSubtitle}>Revisa las fotos y decide si cada habitación puede quedar disponible.</Text>
      </View>
      {error ? <ErrorBanner message={error} /> : null}
      <SuccessToast message={mensaje} />

      <View style={styles.summary}>
        <View style={styles.summaryIcon}><Ionicons name="time-outline" size={19} color={colors.primary} /></View>
        <Text style={styles.summaryText}>{solicitudes.length} solicitud{solicitudes.length === 1 ? '' : 'es'} pendiente{solicitudes.length === 1 ? '' : 's'}</Text>
      </View>

      {solicitudes.length === 0 ? (
        <EmptyState message="No hay habitaciones esperando validación." icon="✓" />
      ) : solicitudes.map((solicitud) => {
        const completados = (solicitud.checklist || []).filter((item) => item.completed).length;
        const total = (solicitud.checklist || []).length;
        const foto = resolveMediaUrl(solicitud.foto);
        return (
          <Card key={solicitud.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.roomIcon}><Ionicons name="bed-outline" size={20} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.roomTitle}>Habitación {solicitud.habitacion?.numero || '—'}</Text>
                <Text style={styles.meta}>Solicitada por {solicitud.cambiado_por?.nombre || 'Housekeeping'} · {fechaHora(solicitud.fecha)}</Text>
              </View>
              <Badge label="Por revisar" color={colors.gold} />
            </View>

            <View style={styles.checklistMeta}>
              <Ionicons name="checkbox-outline" size={16} color={colors.primaryLight} />
              <Text style={styles.checklistText}>Checklist: {completados} de {total} puntos marcados</Text>
            </View>

            {foto ? <Image source={{ uri: foto }} style={styles.photo} resizeMode="cover" /> : (
              <View style={styles.noPhoto}><Ionicons name="image-outline" size={19} color={colors.textMuted} /><Text style={styles.noPhotoText}>Sin fotografía adjunta</Text></View>
            )}

            <View style={styles.actions}>
              <View style={{ flex: 1 }}>
                <Button title="Rechazar" variant="danger" onPress={() => resolver(solicitud, false)} loading={busyId === solicitud.id} disabled={busyId !== null} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="Aprobar y dejar disponible" onPress={() => resolver(solicitud, true)} loading={busyId === solicitud.id} disabled={busyId !== null} />
              </View>
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = {
  pageHeading: { marginBottom: spacing.md },
  pageTitle: { color: colors.primary, fontFamily: fonts.title, fontSize: 29 },
  pageSubtitle: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13, marginTop: 3 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surfaceBrand, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  summaryIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  summaryText: { color: colors.primary, fontFamily: fonts.bodyBold, fontSize: 13 },
  card: { marginBottom: spacing.md, gap: spacing.md },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  roomIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.surfaceBrand, alignItems: 'center', justifyContent: 'center' },
  roomTitle: { color: colors.primary, fontFamily: fonts.titleAlt, fontSize: 20 },
  meta: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 11, marginTop: 3 },
  checklistMeta: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  checklistText: { color: colors.text, fontFamily: fonts.body, fontSize: 12 },
  photo: { width: '100%', height: 220, borderRadius: radius.md, backgroundColor: colors.surface },
  noPhoto: { minHeight: 96, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  noPhotoText: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  success: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.sm, marginBottom: spacing.sm, backgroundColor: colors.surfaceBrand, borderRadius: radius.md },
  successText: { flex: 1, color: colors.primary, fontFamily: fonts.bodyBold, fontSize: 12 },
};
