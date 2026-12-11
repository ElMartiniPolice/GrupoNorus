"""
Middleware de reasignación diaria de habitaciones — Grupo Norus.

Cada día laboral (lunes a viernes por defecto, configurable con
`DIAS_LABORALES`), la primera petición que llega a la API ejecuta la
reasignación aleatoria de habitaciones entre las mucamas activas de
cada sede (CP-HAB-01).

Diseño:
- El dedupe fuerte lo da el modelo `ReasignacionDiaria` (único por
  sede y fecha): aunque el servidor se reinicie a mitad del día, el
  plan no se vuelve a regenerar.
- Un caché en memoria por proceso evita consultar la bitácora en cada
  request después de la primera.
- Nunca interrumpe la petición del usuario: cualquier error se registra
  en el log y la respuesta sigue su curso normal.
"""
import logging
import sys

from django.conf import settings
from django.utils import timezone

logger = logging.getLogger(__name__)

# Caché por proceso: última fecha ya evaluada por este middleware.
_fecha_evaluada = None


class ReasignacionDiariaMiddleware:
    """Dispara `reasignar_habitaciones_aleatorio` una vez por día laboral."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        self._ejecutar_si_corresponde(request)
        return self.get_response(request)

    def _ejecutar_si_corresponde(self, request):
        global _fecha_evaluada

        if not getattr(settings, 'REASIGNACION_DIARIA_HABITACIONES', False):
            return
        if 'test' in sys.argv or 'pytest' in sys.modules:
            return  # no interferir con las pruebas automatizadas
        if not request.path.startswith('/api/'):
            return

        hoy = timezone.localdate()
        if _fecha_evaluada == hoy:
            return  # ya se evaluó hoy en este proceso
        _fecha_evaluada = hoy

        if hoy.weekday() not in getattr(settings, 'DIAS_LABORALES', (0, 1, 2, 3, 4)):
            return  # fin de semana / día no laboral

        try:
            from .services import reasignar_habitaciones_aleatorio

            resumen = reasignar_habitaciones_aleatorio(solo_si_pendiente=True)
            for fila in resumen:
                if not fila['omitida']:
                    logger.info(
                        'Reasignación diaria %s: %d habitaciones entre %d mucamas '
                        '(%d cambios).',
                        fila['sede'], fila['habitaciones'], fila['mucamas'],
                        fila['cambiadas'],
                    )
        except Exception:  # noqa: BLE001 — la petición no debe fallar jamás
            logger.exception(
                'Error al ejecutar la reasignación diaria de habitaciones.'
            )
