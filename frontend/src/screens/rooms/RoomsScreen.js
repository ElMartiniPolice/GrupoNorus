/** NORUS — Gestión de habitaciones: búsqueda y filtros sobre la API real. */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View, TextInput, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { roomService } from '../../services/roomService';
import { userService } from '../../services/userService';
import { colors, fonts, spacing, radius, roomEstadoColor, roomEstadoTextColor } from '../../theme';
import { Badge, Button, Card, ChipSelect, EmptyState, ErrorBanner, Input, Loading, Screen, Select, makeErrorHandler } from '../../components/ui';
import { habLabel } from '../../utils/labels';

const STATES = [
  { id: 'TODAS', text: 'Todas', icon: 'grid-outline' },
  { id: 'DISPONIBLE', text: 'Disponibles', icon: 'checkmark-circle-outline' },
  { id: 'OCUPADA', text: 'Ocupadas', icon: 'bed-outline' },
  { id: 'LIMPIEZA', text: 'En limpieza', icon: 'sparkles-outline' },
  { id: 'MANTENCION', text: 'Mantención', icon: 'construct-outline' },
];
const tipoLabel = (tipo) => typeof tipo === 'object' ? (tipo?.nombre || '—') : (tipo || '—');

export default function RoomsScreen({ navigation }) {
  const { logout, user } = useAuth();
  const { width } = useWindowDimensions();
  const esAdmin = user?.rol_nombre === 'ADMINISTRADOR';
  const esOperario = user?.rol_nombre === 'OPERARIO';
  const esHousekeeping = String(user?.area_nombre || '').trim().toUpperCase() === 'HOUSEKEEPING';
  const puedeAsignar = esAdmin || user?.rol_nombre === 'SUPERVISOR';
  const [rooms, setRooms] = useState(null);
  const [tipos, setTipos] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [sedeNueva, setSedeNueva] = useState(null);
  const [housekeepers, setHousekeepers] = useState([]);
  const [estado, setEstado] = useState('TODAS');
  const [search, setSearch] = useState('');
  const [crearAbierto, setCrearAbierto] = useState(false);
  const [numeroNuevo, setNumeroNuevo] = useState('');
  const [tipoNuevo, setTipoNuevo] = useState(null);
  const [asignandoId, setAsignandoId] = useState(null);
  const [responsableNuevo, setResponsableNuevo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const onError = useCallback(makeErrorHandler(logout), [logout]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setRooms(null);
    setRefreshing(true);
    try {
      const [data, tiposData, usuariosData, sedesData] = await Promise.all([
        roomService.list(),
        roomService.tipos(),
        puedeAsignar ? userService.list() : Promise.resolve([]),
        userService.sedes().catch(() => []),
      ]);
      const listaSedes = Array.isArray(sedesData) ? sedesData : [];
      setRooms(Array.isArray(data) ? data : []);
      setTipos(Array.isArray(tiposData) ? tiposData : []);
      setSedes(listaSedes);
      setSedeNueva((actual) => actual ?? user?.sede ?? listaSedes[0]?.id ?? null);
      setHousekeepers(
        (Array.isArray(usuariosData) ? usuariosData : []).filter(
          (item) => item.is_active !== false
            && item.rol_nombre === 'OPERARIO'
            && String(item.area_nombre || '').trim().toUpperCase() === 'HOUSEKEEPING',
        ),
      );
      setError('');
    } catch (e) { const m = onError(e); if (m) setError(m); }
    finally { setRefreshing(false); }
  }, [onError, puedeAsignar, user?.sede]);
  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(true); }, [load]));

  // CP-DP-02 (ajuste): una mucama solo lista SUS habitaciones asignadas.
  // (El acceso a habitaciones de sus tareas/incidencias sigue disponible
  // desde el detalle de cada tarea; mantención ve las de sus tareas.)
  const roomsVisibles = useMemo(() => (
    esOperario && esHousekeeping
      ? (rooms || []).filter((r) => String(r.asignada_a?.id ?? '') === String(user?.id ?? ''))
      : rooms
  ), [rooms, esOperario, esHousekeeping, user?.id]);

  const counts = useMemo(() => {
    const tally = { TODAS: roomsVisibles?.length || 0 };
    STATES.slice(1).forEach((s) => { tally[s.id] = (roomsVisibles || []).filter((r) => r.estado === s.id).length; });
    return tally;
  }, [roomsVisibles]);

  const filtered = useMemo(() => (roomsVisibles || []).filter((r) => {
    const matchEstado = estado === 'TODAS' || r.estado === estado;
    const matchSearch = String(habLabel(r)).toLowerCase().includes(search.trim().toLowerCase());
    return matchEstado && matchSearch;
  }), [roomsVisibles, estado, search]);

  const gridWidth = width >= 1180 ? '31.8%' : width >= 710 ? '48.7%' : '100%';

  const sedeOpciones = sedes.length
    ? sedes
    : user?.sede
      ? [{ id: user.sede, nombre: user.sede_nombre || 'Mi sede' }]
      : [];

  const crearHabitacion = async () => {
    setError('');
    if (!numeroNuevo.trim()) return setError('Ingrese el número de habitación.');
    if (!tipoNuevo) return setError('Seleccione el tipo de habitación.');
    if (!sedeNueva) return setError('Seleccione la sede de la habitación.');
    setSaving(true);
    try {
      await roomService.create({ numero: numeroNuevo.trim(), tipo: tipoNuevo, sede: sedeNueva });
      setNumeroNuevo('');
      setTipoNuevo(null);
      setCrearAbierto(false);
      await load(true);
    } catch (e) { const m = onError(e); if (m) setError(m); }
    finally { setSaving(false); }
  };

  const asignarHabitacion = async (roomId) => {
    setError('');
    if (!responsableNuevo) return setError('Seleccione una mucama responsable.');
    setSaving(true);
    try {
      await roomService.update(roomId, { asignada_a: responsableNuevo });
      setAsignandoId(null);
      setResponsableNuevo(null);
      await load(true);
    } catch (e) { const m = onError(e); if (m) setError(m); }
    finally { setSaving(false); }
  };

  /** Reasignación aleatoria manual de las habitaciones de la sede. */
  const reasignarHabitaciones = () => {
    Alert.alert(
      'Reasignar habitaciones',
      '¿Distribuir aleatoriamente las habitaciones de la sede entre las mucamas activas?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Reasignar',
          onPress: async () => {
            setSaving(true);
            try {
              const r = await roomService.reasignarHoy();
              Alert.alert('Reasignación lista', r?.detail || 'Habitaciones reasignadas.');
              await load(true);
            } catch (e) { const m = onError(e); if (m) setError(m); }
            finally { setSaving(false); }
          },
        },
      ],
    );
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => load(true)}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.overline}>CONTROL OPERATIVO</Text>
          <Text style={styles.title}>{user?.rol_nombre === 'OPERARIO' ? 'Mis habitaciones' : 'Habitaciones'}</Text>
          <Text style={styles.description}>Consulta disponibilidad, inventario y cambios de estado.</Text>
        </View>
        <View style={styles.totalPill}><Ionicons name="bed-outline" size={17} color={colors.primary} /><Text style={styles.totalText}>{counts.TODAS} habitaciones</Text></View>
        {esAdmin ? (
          <View style={styles.headerButtons}>
            <TouchableOpacity
              style={styles.addButton}
              onPress={reasignarHabitaciones}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Reasignar habitaciones aleatoriamente entre mucamas"
            >
              <Ionicons name="shuffle" size={21} color={colors.white} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setCrearAbierto((open) => !open)}
              accessibilityRole="button"
              accessibilityLabel="Crear habitación"
            >
              <Ionicons name={crearAbierto ? 'close' : 'add'} size={21} color={colors.white} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {error ? <ErrorBanner message={error} /> : null}
      {crearAbierto ? (
        <Card elevationLevel="level2" style={styles.formCard}>
          <Text style={styles.formTitle}>Nueva habitación</Text>
          <Select
            label="Sede"
            options={sedeOpciones}
            value={sedeNueva}
            onChange={setSedeNueva}
            keyBy="id"
            labelKey="nombre"
            placeholder="Seleccione una sede"
            helper="La habitación se creará en la sede seleccionada."
          />
          <Input label="Número de habitación" placeholder="Ej: 204" value={numeroNuevo} onChangeText={setNumeroNuevo} maxLength={10} />
          <ChipSelect label="Tipo de habitación" options={tipos} value={tipoNuevo} onChange={setTipoNuevo} keyBy="id" labelKey="nombre" />
          <Button title="Crear habitación" onPress={crearHabitacion} loading={saving} disabled={saving} />
        </Card>
      ) : null}
      <View style={styles.countsRow}>
        {STATES.slice(1).map((s) => (
          <TouchableOpacity key={s.id} accessibilityRole="button" onPress={() => setEstado(estado === s.id ? 'TODAS' : s.id)} style={[styles.statusTile, estado === s.id && styles.selectedTile]}>
            <View style={[styles.statusIcon, { backgroundColor: roomEstadoColor[s.id] + '1D' }]}><Ionicons name={s.icon} color={roomEstadoColor[s.id]} size={18} /></View>
            <Text style={styles.statusNumber}>{counts[s.id]}</Text>
            <Text style={styles.statusLabel}>{s.text}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.filtersPanel}>
        <View style={styles.searchBox}><Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput accessibilityLabel="Buscar habitación" placeholder="Buscar por número de habitación" placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} style={styles.searchInput} />
          {search ? <TouchableOpacity onPress={() => setSearch('')} accessibilityLabel="Limpiar búsqueda"><Ionicons name="close-circle" size={17} color={colors.textMuted} /></TouchableOpacity> : null}
        </View>
        <View style={styles.filters}>
          {STATES.map((s) => (
            <TouchableOpacity key={s.id} onPress={() => setEstado(s.id)} accessibilityRole="button" accessibilityState={{ selected: estado === s.id }} style={[styles.chip, estado === s.id && styles.chipActive]}>
              <Text style={[styles.chipText, estado === s.id && styles.chipTextActive]}>{s.text}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.resultHead}><Text style={styles.results}>Habitaciones encontradas: {filtered.length}</Text><Text style={styles.results}>Selecciona una habitación para ver el detalle</Text></View>
      {!rooms && !error ? <Loading label="Cargando habitaciones…" /> : null}
      {rooms && filtered.length === 0 && !error ? <EmptyState message="No encontramos habitaciones con estos filtros." icon="⌕" /> : null}
      <View style={styles.grid}>
        {filtered.map((r) => {
          const color = roomEstadoColor[r.estado] || colors.primaryLight;
          const stateMeta = STATES.find(s => s.id === r.estado);
          return (
            <View key={r.id} style={[styles.roomCard, { width: gridWidth }]}>
              <View style={[styles.roomStrip, { backgroundColor: color }]} />
              <TouchableOpacity
                style={styles.roomInner}
                onPress={() => navigation.navigate('RoomDetail', { id: r.id })}
                accessibilityRole="button"
                accessibilityLabel={`Ver detalle de habitacion ${r.numero}`}
                activeOpacity={0.88}
              >
                <View style={styles.roomHeader}>
                  <View style={styles.roomIcon}><Ionicons name="bed-outline" size={21} color={colors.primary} /></View>
                  <Badge label={stateMeta?.text || r.estado || '\u2014'} color={color} textColor={roomEstadoTextColor[r.estado]} prominent />
                </View>
                <Text style={styles.roomName}>{`Habitaci\u00f3n ${habLabel(r)}`}</Text>
                <Text style={styles.roomType}>{tipoLabel(r.tipo)}</Text>
                <Text style={styles.assigneeText}>
                  Responsable: {r.asignada_a ? `${r.asignada_a.nombre} ${r.asignada_a.apellido || ''}`.trim() : 'Sin asignar'}
                </Text>
                <View style={styles.divider} />
                <View style={styles.roomInventory}>
                  <Ionicons name={r.items_faltantes_count > 0 ? 'alert-circle-outline' : 'checkmark-circle-outline'} size={16} color={r.items_faltantes_count > 0 ? colors.coral : colors.primaryLight} />
                  <Text style={styles.inventoryText}>{r.items_faltantes_count > 0 ? `${r.items_faltantes_count} faltante(s)` : 'Inventario OK'}</Text>
                </View>
              </TouchableOpacity>
              {puedeAsignar ? (
                <View style={styles.roomActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                      setAsignandoId(asignandoId === r.id ? null : r.id);
                      setResponsableNuevo(r.asignada_a?.id || null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Asignar housekeeping a habitacion ${r.numero}`}
                  >
                    <Ionicons name="people-outline" size={16} color={colors.primaryLight} />
                    <Text style={styles.openText}>Asignar</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              {asignandoId === r.id ? (
                <View style={styles.assignPanel}>
                  <ChipSelect
                    label="Mucama encargada"
                    options={housekeepers}
                    value={responsableNuevo}
                    onChange={setResponsableNuevo}
                    keyBy="id"
                    labelKey="nombre"
                  />
                  {housekeepers.length === 0 ? <Text style={styles.noStaff}>No hay personal activo de housekeeping.</Text> : null}
                  <Button title={'Guardar asignaci\u00f3n'} onPress={() => asignarHabitacion(r.id)} loading={saving} disabled={saving || housekeepers.length === 0} />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 15, marginBottom: 23 },
  overline: { color: colors.primaryLight, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.7, marginBottom: 6 },
  title: { color: colors.primary, fontFamily: fonts.title, fontSize: 34 },
  description: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 13, marginTop: 4 },
  totalPill: { backgroundColor: colors.surfaceBrand, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 8 },
  totalText: { color: colors.primary, fontFamily: fonts.bodyBold, fontSize: 12 },
  addButton: { width: 42, height: 42, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  headerButtons: { flexDirection: 'row', gap: 8 },
  formCard: { marginBottom: 20, padding: 18, gap: 10 },
  formTitle: { fontFamily: fonts.titleAlt, fontSize: 21, color: colors.primary },
  countsRow: { flexDirection: 'row', gap: '1.5%', rowGap: 10, flexWrap: 'wrap', marginBottom: 20 },
  statusTile: { backgroundColor: colors.white, minWidth: 140, flexBasis: '23.8%', flexGrow: 1, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, minHeight: 115 },
  selectedTile: { borderColor: colors.primaryLight, borderWidth: 2, backgroundColor: '#F4F9FC' },
  statusIcon: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 9 },
  statusNumber: { fontFamily: fonts.bodyBold, fontSize: 24, color: colors.primary },
  statusLabel: { fontFamily: fonts.body, color: colors.textMuted, fontSize: 12, marginTop: 2 },
  filtersPanel: { backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 15, marginBottom: 17, gap: 12 },
  searchBox: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 13, minHeight: 44, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.primary, paddingVertical: 8, outlineStyle: 'none' },
  filters: { flexDirection: 'row', gap: 7, flexWrap: 'wrap' },
  chip: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primary },
  chipTextActive: { color: colors.white },
  resultHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginBottom: 14 },
  results: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: '2%', rowGap: 13 },
  roomCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: 'hidden', minWidth: 240, flexGrow: 1 },
  roomStrip: { height: 5 }, roomInner: { padding: 19 },
  roomHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  roomIcon: { width: 39, height: 39, borderRadius: 12, backgroundColor: colors.surfaceBrand, alignItems: 'center', justifyContent: 'center' },
  roomName: { fontFamily: fonts.serif, fontSize: 22, color: colors.primary },
  roomType: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 4 },
  assigneeText: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 8 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 16 },
  roomBottom: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  roomInventory: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  inventoryText: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  roomActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 12, paddingHorizontal: 19, paddingBottom: 12 },
  actionButton: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5 },
  assignPanel: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, gap: 8 },
  noStaff: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  openText: { fontFamily: fonts.bodyBold, color: colors.primaryLight, fontSize: 12 },
});
