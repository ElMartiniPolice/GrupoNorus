import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, spacing } from '../theme';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const dismissToast = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setToast(null);
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    if (!message) return;
    if (timer.current) clearTimeout(timer.current);
    setToast({ message: String(message), type });
    timer.current = setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => () => timer.current && clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      <View style={styles.root}>
        {children}
        {toast ? <ToastViewport toast={toast} onDismiss={dismissToast} /> : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast debe usarse dentro de ToastProvider.');
  return context;
}

export function ToastTrigger({ message, type = 'error' }) {
  const { showToast } = useToast();
  useEffect(() => {
    if (message) showToast(message, type);
  }, [message, showToast, type]);
  return null;
}

function ToastViewport({ toast, onDismiss }) {
  const success = toast.type === 'success';
  const accent = success ? colors.primaryLight : colors.coral;
  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      <View accessibilityRole="alert" style={[styles.bubble, { borderLeftColor: accent }]}>
        <Ionicons name={success ? 'checkmark-circle' : 'alert-circle'} size={20} color={accent} />
        <Text style={styles.message}>{toast.message}</Text>
        <TouchableOpacity onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Cerrar aviso" style={styles.close}>
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overlay: { position: 'absolute', top: 14, left: 14, right: 14, alignItems: 'center', zIndex: 10000, elevation: 10000 },
  bubble: { width: '100%', maxWidth: 560, minHeight: 54, backgroundColor: colors.white, borderRadius: radius.md, borderLeftWidth: 4, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, boxShadow: '0 5px 18px rgba(10, 35, 55, 0.2)', elevation: 8 },
  message: { flex: 1, color: colors.text, fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18 },
  close: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
});
