"""
Servicios de habitaciones — Grupo Norus.

CP-DP-02: los OPERARIOS solo acceden a "sus" habitaciones y al
registro fotográfico de cada una.

Reasignación diaria: cada día laboral las habitaciones de cada sede se
redistribuyen aleatoriamente entre sus mucamas activas.
"""
import random

from django.db import IntegrityError, transaction
from django.utils import timezone
from django.db.models import Q

from apps.notifications.services import notificar
from apps.users.models import Sede, Usuario

from .models import Habitacion, ItemInventario, PlantillaInventario, ReasignacionDiaria


def habitaciones_del_operario(user):
    """
    Habitaciones vinculadas a un OPERARIO: aquellas donde tiene tareas
    asignadas o donde reportó una incidencia, siempre dentro de su sede.

    El llamador debe verificar el rol con `is_operario(user)`.
    """
    if not (user and user.is_authenticated):
        return Habitacion.objects.none()
    sede = getattr(user, 'sede', None)
    if sede is None:
        return Habitacion.objects.none()
    return Habitacion.objects.filter(sede=sede).filter(
        Q(asignada_a=user)
        | Q(tareas__asignado_a=user)
        | Q(incidencias__reportado_por=user),
    ).distinct()


def aplicar_plantilla_a_habitacion(habitacion, sobrescribir_cantidades=False, notificar_operario=True):
    """
    Aplica la plantilla estándar correspondiente al tipo de la habitación.
    Crea los artículos faltantes y, opcionalmente, actualiza las cantidades esperadas.
    Notifica al operario de housekeeping asignado si existe.
    Retorna una tupla (creados_count, actualizados_count).
    """
    if not habitacion or not habitacion.tipo_id:
        return 0, 0

    plantillas = PlantillaInventario.objects.filter(
        tipo_habitacion=habitacion.tipo,
        sede=habitacion.sede,
    )
    if not plantillas.exists():
        return 0, 0

    creados = 0
    actualizados = 0

    for p in plantillas:
        item = ItemInventario.objects.filter(
            habitacion=habitacion,
            nombre__iexact=p.nombre,
        ).first()

        if item:
            if sobrescribir_cantidades:
                item.cantidad_esperada = p.cantidad
                item.cantidad = p.cantidad
                item.categoria = p.categoria
                if item.cantidad_actual > p.cantidad:
                    item.cantidad_actual = p.cantidad
                item.save()
                actualizados += 1
        else:
            ItemInventario.objects.create(
                habitacion=habitacion,
                nombre=p.nombre,
                categoria=p.categoria,
                cantidad=p.cantidad,
                cantidad_esperada=p.cantidad,
                cantidad_actual=p.cantidad,
                estado='COMPLETO',
            )
            creados += 1

    if notificar_operario and habitacion.asignada_a_id:
        notificar(
            usuario_id=habitacion.asignada_a_id,
            titulo=f'Inventario Hab. {habitacion.numero}',
            mensaje=(
                f'Se ha aplicado la dotación estándar de inventario para la '
                f'habitación {habitacion.numero}. Revisa los artículos a tu cargo.'
            ),
        )

    return creados, actualizados


def mucamas_de_sede(sede):
    """Mucamas activas de la sede (OPERARIO del área HOUSEKEEPING)."""
    return list(
        Usuario.objects.filter(
            is_active=True,
            sede=sede,
            rol__nombre='OPERARIO',
            area__nombre__iexact='HOUSEKEEPING',
        ).order_by('id')
    )


def reasignar_habitaciones_aleatorio(sede=None, notificar_plan=True, solo_si_pendiente=False):
    """
    Reasignación aleatoria de habitaciones entre las mucamas de la sede.

    - Baraja las habitaciones de la sede y las reparte en bloques
      equilibrados entre las mucamas activas (cuota i % n).
    - Si la sede no tiene mucamas activas, limpia las asignaciones obsoletas.
    - Notifica a cada mucama su plan del día.

    Args:
        sede: procesa solo esta sede; `None` procesa todas las activas.
        notificar_plan: envía la notificación con el plan a cada mucama.
        solo_si_pendiente: no reejecutar si ya existe registro del día
            (usado por el middleware para correr una vez por día laboral).

    Retorna una lista con el resumen por sede:
        {sede, sede_id, habitaciones, mucamas, cambiadas, omitida}
    """
    sedes = [sede] if sede else list(Sede.objects.filter(activa=True))
    resumen = []

    for sede_actual in sedes:
        fila = {
            'sede': sede_actual.nombre,
            'sede_id': sede_actual.id,
            'habitaciones': 0,
            'mucamas': 0,
            'cambiadas': 0,
            'omitida': False,
        }

        if solo_si_pendiente and ReasignacionDiaria.objects.filter(
            sede=sede_actual, fecha=timezone.localdate(),
        ).exists():
            fila['omitida'] = True
            resumen.append(fila)
            continue

        mucamas = mucamas_de_sede(sede_actual)
        habitaciones = list(
            Habitacion.objects.filter(sede=sede_actual).order_by('id')
        )
        fila['habitaciones'] = len(habitaciones)
        fila['mucamas'] = len(mucamas)

        if not mucamas:
            # Sin personal activo: dejar habitaciones sin responsable.
            fila['cambiadas'] = Habitacion.objects.filter(
                sede=sede_actual, asignada_a__isnull=False,
            ).update(asignada_a=None)
            resumen.append(fila)
            continue

        random.shuffle(habitaciones)
        with transaction.atomic():
            for indice, habitacion in enumerate(habitaciones):
                mucama = mucamas[indice % len(mucamas)]
                if habitacion.asignada_a_id != mucama.id:
                    habitacion.asignada_a = mucama
                    habitacion.save(update_fields=['asignada_a'])
                    fila['cambiadas'] += 1

            if solo_si_pendiente:
                try:
                    ReasignacionDiaria.objects.create(
                        sede=sede_actual,
                        fecha=timezone.localdate(),
                        total_habitaciones=len(habitaciones),
                        total_mucamas=len(mucamas),
                        habitaciones_cambiadas=fila['cambiadas'],
                    )
                except IntegrityError:
                    # Otra petición concurrente ya registró el plan de hoy.
                    fila['omitida'] = True

        if notificar_plan and not fila['omitida']:
            for mucama in mucamas:
                numeros = [
                    h.numero for h in habitaciones
                    if h.asignada_a_id == mucama.id
                ]
                if numeros:
                    detalle = ', '.join(numeros[:12])
                    if len(numeros) > 12:
                        detalle += '…'
                    notificar(
                        usuario_id=mucama.id,
                        titulo='Plan de limpieza de hoy',
                        mensaje=(
                            f'Se te asignaron {len(numeros)} habitación(es): '
                            f'{detalle}.'
                        ),
                    )

            # Resumen para los coordinadores de la sede (admin/recepción).
            coordinadores = Usuario.objects.filter(
                is_active=True,
                sede=sede_actual,
                rol__nombre__in=['ADMINISTRADOR', 'RECEPCION', 'SUPERVISOR'],
            )
            for coordinador in coordinadores:
                notificar(
                    usuario_id=coordinador.id,
                    titulo='Plan de habitaciones de hoy',
                    mensaje=(
                        f'{sede_actual.nombre}: se reasignaron aleatoriamente '
                        f'{len(habitaciones)} habitaciones entre '
                        f'{len(mucamas)} mucamas.'
                    ),
                )

        resumen.append(fila)

    return resumen
