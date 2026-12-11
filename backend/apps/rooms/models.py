"""
Modelos de habitaciones y estadías — Grupo Norus.

CU1: check-in / check-out de huéspedes.
CU3: check-in (la habitación pasa a OCUPADA).
CU10: monitoreo de habitaciones y detección de conflictos de estadía.
CP-HAB-01: gestión de habitaciones.
"""
from django.db import models

from apps.users.models import Rol, Sede, Usuario

ESTADOS_HABITACION = [
    ('DISPONIBLE', 'Disponible'),
    ('OCUPADA', 'Ocupada'),
    ('SUCIA', 'Sucia'),
    ('LIMPIEZA', 'Limpieza'),
    ('MANTENCION', 'Mantención'),
]


class TipoHabitacion(models.Model):
    """Catálogo de tipos de habitación (Simple, Doble, Suite, ...)."""
    nombre = models.CharField(max_length=50, unique=True)

    class Meta:
        db_table = 'tipo_habitacion'
        ordering = ['nombre']
        verbose_name = 'tipo de habitación'
        verbose_name_plural = 'tipos de habitación'

    def __str__(self):
        return self.nombre


class Habitacion(models.Model):
    """Habitación del apart-hotel (CU1/CU3/CU10, CP-HAB-01)."""
    sede = models.ForeignKey(
        Sede,
        on_delete=models.PROTECT,
        related_name='habitaciones',
        null=True,
        blank=True,
        verbose_name='sede',
    )
    numero = models.CharField(max_length=10)
    tipo = models.ForeignKey(
        TipoHabitacion,
        on_delete=models.PROTECT,
        related_name='habitaciones',
    )
    asignada_a = models.ForeignKey(
        Usuario,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='habitaciones_asignadas',
        verbose_name='responsable de housekeeping',
    )
    estado = models.CharField(
        max_length=20,
        choices=ESTADOS_HABITACION,
        default='DISPONIBLE',
    )

    class Meta:
        db_table = 'habitacion'
        ordering = ['sede__nombre', 'numero']
        unique_together = ('sede', 'numero')
        verbose_name = 'habitación'
        verbose_name_plural = 'habitaciones'

    def __str__(self):
        return f'{self.numero} ({self.estado})'


class RegistroEstadia(models.Model):
    """
    Registro de estadía de un huésped (CU1/CU3/CU10).

    - `salida` en NULL significa que la estadía está ACTIVA
      (el frontend detecta la estadía activa con `!estadia.salida`).
    - `salida_prevista` guarda la fecha de salida planificada que envía
      el frontend al crear el check-in (no cierra la estadía).
    - `conflicto` marca estadías duplicadas sobre la misma habitación
      (dos huéspedes activos a la vez) — alimenta el KPI3.
    - `registrado_por` indica quién realizó el check-in (recepción/admin).
    """
    habitacion = models.ForeignKey(
        Habitacion,
        on_delete=models.CASCADE,
        related_name='estadias',
    )
    huesped = models.CharField(max_length=150)
    llegada = models.DateField()
    salida = models.DateField(null=True, blank=True)
    salida_prevista = models.DateField(null=True, blank=True)
    conflicto = models.BooleanField(default=False)
    registrado_por = models.ForeignKey(
        Usuario,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='estadias_registradas',
    )

    class Meta:
        db_table = 'registro_estadia'
        ordering = ['-llegada']
        verbose_name = 'registro de estadía'
        verbose_name_plural = 'registros de estadía'

    def __str__(self):
        return f'{self.huesped} · Hab. {self.habitacion_id}'


class CambioEstadoHabitacion(models.Model):
    """
    Historial de cambios de estado de una habitación (CU10 / CP-DP-02).

    Cada vez que se cambia el estado de una habitación se registra el
    estado anterior, el nuevo, quién lo hizo y una fotografía opcional
    (los operarios adjuntan fotos al terminar la limpieza/mantención).
    """
    habitacion = models.ForeignKey(
        Habitacion,
        on_delete=models.CASCADE,
        related_name='cambios_estado',
    )
    estado_anterior = models.CharField(
        max_length=20,
        choices=ESTADOS_HABITACION,
    )
    estado_nuevo = models.CharField(
        max_length=20,
        choices=ESTADOS_HABITACION,
    )
    foto = models.ImageField(upload_to='cambios_estado/', blank=True, null=True)
    cambiado_por = models.ForeignKey(
        Usuario,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='cambios_estado',
    )
    fecha = models.DateTimeField(auto_now_add=True)
    checklist = models.JSONField(default=list, blank=True)
    pendiente_validacion = models.BooleanField(default=False)
    resultado_validacion = models.CharField(
        max_length=12,
        choices=[('APROBADA', 'Aprobada'), ('RECHAZADA', 'Rechazada')],
        null=True,
        blank=True,
    )
    observacion_validacion = models.CharField(max_length=255, blank=True, default='')
    validado_por = models.ForeignKey(
        Usuario, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='cambios_estado_validados',
    )
    validado_en = models.DateTimeField(null=True, blank=True)


    class Meta:
        db_table = 'cambio_estado_habitacion'
        ordering = ['-fecha']
        verbose_name = 'cambio de estado de habitación'
        verbose_name_plural = 'cambios de estado de habitación'

    def __str__(self):
        return (
            f'Hab. {self.habitacion_id}: '
            f'{self.estado_anterior} → {self.estado_nuevo}'
        )


class ChecklistCargo(models.Model):
    """Tareas configurables que debe completar un cargo durante el proceso."""
    sede = models.ForeignKey(
        Sede, on_delete=models.CASCADE, null=True, blank=True,
        related_name='checklists_cargo',
    )
    cargo = models.ForeignKey(Rol, on_delete=models.CASCADE, related_name='checklists')
    habitacion = models.ForeignKey(
        Habitacion, on_delete=models.CASCADE, null=True, blank=True,
        related_name='checklists_configuradas',
    )
    titulo = models.CharField(max_length=160)
    activo = models.BooleanField(default=True)
    orden = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'checklist_cargo'
        ordering = ['cargo__nombre', 'orden', 'id']

    def __str__(self):
        return f'{self.cargo.nombre}: {self.titulo}'


CATEGORIAS_INVENTARIO = [
    ('BLANQUERIA', 'Blanquería'),
    ('ELECTRODOMESTICOS', 'Electrodomésticos'),
    ('MENAJE', 'Menaje y Cocina'),
    ('MOBILIARIO', 'Mobiliario'),
    ('BANO', 'Artículos de Baño'),
    ('OTROS', 'Otros'),
]

ESTADOS_INVENTARIO = [
    ('COMPLETO', 'Completo'),
    ('FALTANTE', 'Faltante'),
    ('PENDIENTE_VALIDACION', 'Pendiente de validación'),
    ('DANADO', 'Dañado'),
    ('SOLICITADO', 'Solicitado'),
]


class PlantillaInventario(models.Model):
    """
    Plantilla de dotación estándar predeterminada por tipo de habitación.
    Define qué artículos y cantidades debe tener cada habitación según su tipo.
    """
    sede = models.ForeignKey(
        Sede,
        on_delete=models.CASCADE,
        related_name='plantillas_inventario',
        null=True,
        blank=True,
        verbose_name='sede',
    )
    tipo_habitacion = models.ForeignKey(
        TipoHabitacion,
        on_delete=models.CASCADE,
        related_name='plantillas_inventario',
    )
    nombre = models.CharField(max_length=100)
    categoria = models.CharField(
        max_length=30,
        choices=CATEGORIAS_INVENTARIO,
        default='OTROS',
    )
    cantidad = models.PositiveIntegerField(default=1)

    class Meta:
        db_table = 'plantilla_inventario'
        ordering = ['sede__nombre', 'tipo_habitacion', 'categoria', 'nombre']
        unique_together = ('sede', 'tipo_habitacion', 'nombre')
        verbose_name = 'plantilla de inventario'
        verbose_name_plural = 'plantillas de inventario'

    def __str__(self):
        return f'{self.nombre} (x{self.cantidad}) · {self.tipo_habitacion.nombre}'


class ItemInventario(models.Model):
    """
    Inventario de artículos por habitación.
    Permite verificar la dotación de cada habitación y solicitar reposición si algo falta o se daña.
    """
    habitacion = models.ForeignKey(
        Habitacion,
        on_delete=models.CASCADE,
        related_name='inventario',
    )
    nombre = models.CharField(max_length=100)
    categoria = models.CharField(
        max_length=30,
        choices=CATEGORIAS_INVENTARIO,
        default='OTROS',
    )
    cantidad = models.PositiveIntegerField(default=1)
    cantidad_esperada = models.PositiveIntegerField(default=1)
    cantidad_actual = models.PositiveIntegerField(default=1)
    estado = models.CharField(
        max_length=25,
        choices=ESTADOS_INVENTARIO,
        default='COMPLETO',
    )
    notas = models.CharField(max_length=255, blank=True, default='')
    solicitado_en = models.DateTimeField(null=True, blank=True)
    solicitado_por = models.ForeignKey(
        Usuario,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='items_inventario_solicitados',
    )
    repuesto_en = models.DateTimeField(null=True, blank=True)
    repuesto_por = models.ForeignKey(
        Usuario,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='items_inventario_repuestos',
    )
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'item_inventario'
        ordering = ['categoria', 'nombre']
        verbose_name = 'ítem de inventario'
        verbose_name_plural = 'ítems de inventario'

    def __str__(self):
        return f'{self.nombre} ({self.cantidad_actual}/{self.cantidad_esperada}) · Hab. {self.habitacion.numero}'

    def save(self, *args, **kwargs):
        # Sincronizar cantidad con cantidad_esperada para compatibilidad
        if self.cantidad_esperada and (not self.cantidad or self.cantidad != self.cantidad_esperada):
            self.cantidad = self.cantidad_esperada
        elif self.cantidad and not self.cantidad_esperada:
            self.cantidad_esperada = self.cantidad

        if self.cantidad_actual is None:
            self.cantidad_actual = self.cantidad_esperada

        super().save(*args, **kwargs)


class ReasignacionDiaria(models.Model):
    """
    Bitácora de la reasignación aleatoria diaria de habitaciones (CP-HAB-01).

    Cada día laboral el sistema redistribuye aleatoriamente las habitaciones
    de cada sede entre sus mucamas activas (OPERARIO + HOUSEKEEPING).
    Un registro por (sede, fecha) garantiza que el plan se genere una sola
    vez al día, aunque el servidor se reinicie, y deja trazabilidad.
    """
    sede = models.ForeignKey(
        Sede,
        on_delete=models.CASCADE,
        related_name='reasignaciones_diarias',
    )
    fecha = models.DateField()
    ejecutada_en = models.DateTimeField(auto_now_add=True)
    total_habitaciones = models.PositiveIntegerField(default=0)
    total_mucamas = models.PositiveIntegerField(default=0)
    habitaciones_cambiadas = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'reasignacion_diaria'
        ordering = ['-fecha', '-id']
        unique_together = ('sede', 'fecha')
        verbose_name = 'reasignación diaria de habitaciones'
        verbose_name_plural = 'reasignaciones diarias de habitaciones'

    def __str__(self):
        return f'{self.fecha} · {self.sede}: {self.habitaciones_cambiadas} cambios'

