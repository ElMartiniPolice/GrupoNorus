/**
 * Tema NORUS — extraído del Manual de Marca.
 *  - Paleta principal (pág. 4): #0B3C5D, #B3CDE0, #FFFFFF, #ECECEC, #328CC1
 *  - Paleta secundaria (pág. 5): #FFC858, #F25F5C
 *  - Tipografías (pág. 6): Cormorant SC (principal),
 *    Garamond → sustituida por EB Garamond (secundaria), Lato (terciaria).
 */

export const colors = {
  primary: '#0B3C5D', // Azul oscuro — headers, navegación, títulos
  primaryLight: '#328CC1', // Azul medio — acentos, acciones, éxito
  primarySoft: '#B3CDE0', // Azul claro — badges, fondos suaves
  white: '#FFFFFF',
  surface: '#F1F6FA', // Azul grisáceo de interfaz: derivación clara de la paleta
  surfaceAlt: '#E8F1F7', // Paneles suaves de apoyo
  surfaceBrand: '#E0EDF5', // Fondo azul pastel para resúmenes
  neutral: '#ECECEC', // Gris oficial del manual
  gold: '#FFC858', // Dorado — destacados, advertencias, pendiente
  coral: '#F25F5C', // Rojo coral — errores, crítico
  text: '#0B3C5D',
  textMuted: '#6B7A87',
  border: '#DBE6EE',
  overlay: 'rgba(11, 60, 93, 0.55)',
};

export const fonts = {
  title: 'CormorantSC_700Bold',
  titleAlt: 'CormorantSC_600SemiBold',
  serif: 'EBGaramond_600SemiBold',
  serifRegular: 'EBGaramond_400Regular',
  body: 'Lato_400Regular',
  bodyBold: 'Lato_700Bold',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };

/** Colores por severidad / prioridad (SLA del informe). */
export const severityColor = {
  CRITICO: colors.coral,
  ALTO: colors.gold,
  MEDIO: colors.primaryLight,
  BAJO: colors.primarySoft,
};

export const severityTextColor = {
  CRITICO: '#C23E3B',
  ALTO: '#8A5B00',
  MEDIO: '#17658C',
  BAJO: '#527186',
};

export const incidentStatusTextColor = {
  REPORTADA: '#8A5B00',
  ATENDIDA: '#17658C',
  RESUELTA: colors.primary,
};

/** Colores por estado de tarea (contrato: PENDIENTE/EN_PROGRESO/COMPLETADA/CANCELADA). */
export const taskEstadoColor = {
  PENDIENTE: colors.gold,
  EN_PROGRESO: colors.primaryLight,
  COMPLETADA: colors.primary,
  CANCELADA: colors.textMuted,
};

/** Tonos con más contraste para leer las etiquetas de estado de tareas. */
export const taskEstadoTextColor = {
  PENDIENTE: '#8A5B00',
  EN_PROGRESO: '#17658C',
  COMPLETADA: colors.primary,
  CANCELADA: '#58636B',
};

/** Colores por prioridad de tarea (femenino — contrato tasks). */
export const prioridadColor = {
  CRITICA: colors.coral,
  ALTA: colors.gold,
  MEDIA: colors.primaryLight,
  BAJA: colors.primarySoft,
};

/** Tonos con más contraste para leer las etiquetas de prioridad. */
export const prioridadTextColor = {
  CRITICA: '#C23E3B',
  ALTA: '#8A5B00',
  MEDIA: '#17658C',
  BAJA: '#527186',
};

/** Colores por estado de habitación. */
export const roomEstadoColor = {
  DISPONIBLE: colors.primaryLight,
  OCUPADA: colors.gold,
  LIMPIEZA: colors.primarySoft,
  SUCIA: colors.gold,
  MANTENCION: colors.coral,
};

/** Tonos con más contraste para leer los estados sobre sus fondos claros. */
export const roomEstadoTextColor = {
  DISPONIBLE: '#17658C',
  OCUPADA: '#8A5B00',
  LIMPIEZA: '#527186',
  SUCIA: '#8A5B00',
  MANTENCION: '#C23E3B',
};
