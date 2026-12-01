import React, { useCallback, useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import api from '../../services/api';
import { roomService } from '../../services/roomService';
import { Button, Card, ChipSelect, ErrorBanner, Input, Loading, Screen, SectionTitle } from '../../components/ui';
import { colors, spacing, radius } from '../../theme';

export default function ChecklistsScreen() {
  const [roles, setRoles] = useState([]);
  const [items, setItems] = useState(null);
  const [cargo, setCargo] = useState('');
  const [habitacion, setHabitacion] = useState('');
  const [habitaciones, setHabitaciones] = useState([]);
  const [filtroCargo, setFiltroCargo] = useState('TODOS');
  const [titulo, setTitulo] = useState('');
  const [editando, setEditando] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [r, c, h] = await Promise.all([api.get('/users/roles/'), roomService.checklistsCargo(), roomService.list()]);
      const listaRoles = r.data.results ?? r.data;
      setRoles(listaRoles);
      setItems(c);
      setHabitaciones((Array.isArray(h) ? h : []).map((room) => ({
        id: String(room.id),
        nombre: `Habitación ${room.numero}`,
      })));
      setCargo((current) => current || String(listaRoles[0]?.id ?? ''));
    } catch (e) {
      setError(e.response?.data?.detail || 'No se pudieron cargar las checklists.');
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visibles = useMemo(() => {
    if (!items) return [];
    return filtroCargo === 'TODOS'
      ? items
      : items.filter((item) => String(item.cargo) === filtroCargo);
  }, [items, filtroCargo]);

  const guardar = async () => {
    if (!titulo.trim() || !cargo) return setError('Selecciona un cargo e ingresa el punto de checklist.');
    setBusy(true);
    setError('');
    try {
      if (editando) {
        await roomService.actualizarChecklistCargo(editando, {
          cargo: Number(cargo),
          habitacion: habitacion ? Number(habitacion) : null,
          titulo: titulo.trim(),
        });
      } else {
        const siguienteOrden = items.filter((item) => String(item.cargo) === cargo).length;
        await roomService.crearChecklistCargo({
          cargo: Number(cargo),
          habitacion: habitacion ? Number(habitacion) : null,
          titulo: titulo.trim(),
          orden: siguienteOrden,
        });
      }
      setTitulo('');
      setEditando(null);
      setHabitacion('');
      await load();
    } catch (e) {
      setError(e.response?.data?.detail || 'No se pudo guardar el punto.');
    } finally {
      setBusy(false);
    }
  };

  const eliminar = async (id) => {
    setBusy(true);
    setError('');
    try {
      await roomService.eliminarChecklistCargo(id);
      if (editando === id) {
        setEditando(null);
        setTitulo('');
        setHabitacion('');
      }
      await load();
    } catch (e) {
      setError(e.response?.data?.detail || 'No se pudo eliminar el punto.');
    } finally {
      setBusy(false);
    }
  };

  if (!items) return <Loading label="Cargando checklists…" />;

  const cantidadCargo = (id) => items.filter((item) => String(item.cargo) === String(id)).length;

  return (
    <Screen>
      <SectionTitle
        title="Checklists por cargo"
        subtitle="Organiza y revisa las tareas de limpieza según el cargo responsable."
      />
      {error ? <ErrorBanner message={error} /> : null}

      <Card style={styles.formCard}>
        <View style={styles.formHeading}>
          <View style={styles.formIcon}><Ionicons name={editando ? 'create-outline' : 'add-outline'} size={20} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.formTitle}>{editando ? 'Editar punto' : 'Agregar punto'}</Text>
            <Text style={styles.formCaption}>Cada punto se mostrará en la checklist del cargo elegido.</Text>
          </View>
        </View>

        <Text style={styles.fieldLabel}>Cargo responsable</Text>
        <View style={styles.filterRow}>
          {roles.map((r) => {
            const selected = cargo === String(r.id);
            return (
              <TouchableOpacity
                key={r.id}
                onPress={() => setCargo(String(r.id))}
                style={[styles.cargoChip, selected && styles.cargoChipSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.cargoChipText, selected && styles.cargoChipTextSelected]}>{r.nombre}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Input
          label="Punto de checklist"
          value={titulo}
          onChangeText={setTitulo}
          placeholder="Ej.: Desinfectar superficies"
        />
        <ChipSelect
          label="Habitación donde aplica"
          options={[{ id: '', nombre: 'Todas las habitaciones' }, ...habitaciones]}
          value={habitacion}
          onChange={(value) => setHabitacion(String(value))}
        />
        <Button title={editando ? 'Guardar cambios' : 'Agregar a la checklist'} onPress={guardar} loading={busy} disabled={busy} />
        {editando ? <Button title="Cancelar edición" variant="ghost" onPress={() => { setEditando(null); setTitulo(''); }} disabled={busy} /> : null}
      </Card>

      <View style={styles.listHeading}>
        <View style={{ flex: 1 }}>
          <Text style={styles.listTitle}>Puntos configurados</Text>
          <Text style={styles.listCaption}>Filtra por cargo para revisar su checklist.</Text>
        </View>
        <View style={styles.totalBadge}><Text style={styles.totalBadgeText}>{visibles.length}</Text></View>
      </View>

      <View style={styles.filterRow}>
        <TouchableOpacity
          onPress={() => setFiltroCargo('TODOS')}
          style={[styles.filterChip, filtroCargo === 'TODOS' && styles.filterChipSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: filtroCargo === 'TODOS' }}
        >
          <Text style={[styles.filterChipText, filtroCargo === 'TODOS' && styles.filterChipTextSelected]}>Todos ({items.length})</Text>
        </TouchableOpacity>
        {roles.map((r) => {
          const selected = filtroCargo === String(r.id);
          const count = cantidadCargo(r.id);
          return (
            <TouchableOpacity
              key={r.id}
              onPress={() => setFiltroCargo(String(r.id))}
              style={[styles.filterChip, selected && styles.filterChipSelected]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.filterChipText, selected && styles.filterChipTextSelected]}>{r.nombre} ({count})</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {visibles.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Ionicons name="clipboard-outline" size={27} color={colors.primaryLight} />
          <Text style={styles.emptyTitle}>Sin puntos para este cargo</Text>
          <Text style={styles.emptyCaption}>Agrega un punto usando el formulario de arriba.</Text>
        </Card>
        ) : visibles.map((item, index) => (
        <Card key={item.id} style={styles.itemCard}>
          <View style={styles.itemTop}>
            <View style={styles.itemNumber}><Text style={styles.itemNumberText}>{index + 1}</Text></View>
            <View style={styles.itemContent}>
              <Text style={styles.itemCargo}>{item.cargo_nombre}</Text>
              <Text style={styles.itemTitle}>{item.titulo}</Text>
              <View style={styles.roomScope}>
                <Ionicons name="bed-outline" size={13} color={colors.primaryLight} />
                <Text style={styles.roomScopeText}>{item.habitacion_numero ? `Habitación ${item.habitacion_numero}` : 'Todas las habitaciones'}</Text>
              </View>
            </View>
          </View>
          <View style={styles.itemActions}>
            <TouchableOpacity
              onPress={() => { setEditando(item.id); setCargo(String(item.cargo)); setHabitacion(item.habitacion ? String(item.habitacion) : ''); setTitulo(item.titulo); }}
              disabled={busy}
              style={styles.editAction}
              accessibilityRole="button"
            >
              <Ionicons name="create-outline" size={17} color={colors.primary} />
              <Text style={styles.editActionText}>Editar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => eliminar(item.id)}
              disabled={busy}
              style={styles.deleteAction}
              accessibilityRole="button"
            >
              <Ionicons name="trash-outline" size={16} color={colors.coral} />
              <Text style={styles.deleteActionText}>Eliminar</Text>
            </TouchableOpacity>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = {
  formCard: { gap: spacing.sm, marginBottom: spacing.lg },
  formHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  formIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: colors.surfaceBrand, alignItems: 'center', justifyContent: 'center' },
  formTitle: { color: colors.primary, fontSize: 17, fontWeight: '700' },
  formCaption: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  fieldLabel: { color: colors.text, fontSize: 12, fontWeight: '700', marginTop: spacing.xs },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  cargoChip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  cargoChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  cargoChipText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  cargoChipTextSelected: { color: colors.white },
  listHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  listTitle: { color: colors.primary, fontSize: 19, fontWeight: '700' },
  listCaption: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  totalBadge: { minWidth: 32, height: 32, borderRadius: radius.pill, backgroundColor: colors.surfaceBrand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  totalBadgeText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  filterChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterChipText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  filterChipTextSelected: { color: colors.white },
  itemCard: { marginBottom: spacing.sm, padding: spacing.md },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  itemNumber: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.surfaceBrand, alignItems: 'center', justifyContent: 'center' },
  itemNumberText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  itemContent: { flex: 1 },
  itemCargo: { color: colors.primaryLight, fontSize: 10, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 3 },
  itemTitle: { color: colors.text, fontSize: 14, fontWeight: '600', lineHeight: 20 },
  roomScope: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 7 },
  roomScopeText: { color: colors.textMuted, fontSize: 11 },
  itemActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 9, marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  editAction: { minWidth: 104, height: 38, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  editActionText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  deleteAction: { minWidth: 104, height: 38, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: `${colors.coral}55`, backgroundColor: `${colors.coral}12`, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  deleteActionText: { color: colors.coral, fontWeight: '700', fontSize: 12 },
  emptyCard: { alignItems: 'center', gap: 7, paddingVertical: spacing.xl, marginBottom: spacing.lg },
  emptyTitle: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  emptyCaption: { color: colors.textMuted, fontSize: 12, textAlign: 'center' },
};
