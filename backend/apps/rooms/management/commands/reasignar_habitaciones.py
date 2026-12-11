"""
Comando: python manage.py reasignar_habitaciones [--sede CODIGO]

Reasigna aleatoriamente las habitaciones de cada sede entre sus mucamas
activas (OPERARIO + HOUSEKEEPING) y notifica el plan del día.

Útil para:
- Ejecución manual (p. ej. cuando se integra una mucama nueva).
- Programar la tarea desde el sistema operativo (Task Scheduler / cron):
    python manage.py reasignar_habitaciones
"""
from django.core.management.base import BaseCommand

from apps.rooms.services import reasignar_habitaciones_aleatorio
from apps.users.models import Sede


class Command(BaseCommand):
    help = (
        'Reasigna aleatoriamente las habitaciones de cada sede entre sus '
        'mucamas activas (distribución equilibrada + notificación del plan).'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--sede',
            default=None,
            help='Código o nombre de la sede a procesar (opcional; por '
                 'defecto se procesan todas las sedes activas).',
        )
        parser.add_argument(
            '--sin-notificar',
            action='store_true',
            help='No enviar notificaciones del plan a las mucamas.',
        )

    def handle(self, *args, **options):
        sede = None
        codigo = (options.get('sede') or '').strip()
        if codigo:
            sede = (
                Sede.objects.filter(codigo__iexact=codigo).first()
                or Sede.objects.filter(nombre__iexact=codigo).first()
            )
            if sede is None:
                self.stderr.write(self.style.ERROR(f'Sede no encontrada: {codigo}'))
                return

        resumen = reasignar_habitaciones_aleatorio(
            sede=sede,
            notificar_plan=not options.get('sin_notificar'),
        )

        for fila in resumen:
            if fila['omitida']:
                self.stdout.write(
                    f"{fila['sede']}: ya se reasignó hoy (omitida)."
                )
                continue
            self.stdout.write(self.style.SUCCESS(
                f"{fila['sede']}: {fila['habitaciones']} habitaciones entre "
                f"{fila['mucamas']} mucamas · {fila['cambiadas']} cambios."
            ))
