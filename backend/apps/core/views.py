"""Vistas del núcleo — panel de KPIs (CP-ADM-01)."""
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.kpis import kpis_por_usuario, resumen_kpis
from apps.core.permissions import IsAdmin, get_user_sede
from apps.users.models import Usuario


class KPIDashboardView(APIView):
    """
    Panel de indicadores para administradores.
    Devuelve los 5 KPIs SMART del proyecto (Sección IV del informe).

    `?usuario=<id>` → devuelve los KPI de esa persona (siempre que
    pertenezca a la misma sede del administrador).
    """
    permission_classes = [IsAuthenticated, IsAdmin]

    def get(self, request):
        sede = get_user_sede(request.user)
        if sede is None:
            return Response(
                {'detail': 'Su usuario no tiene una sede asignada.'},
                status=403,
            )
        usuario_id = request.query_params.get('usuario')
        usuario = None
        if usuario_id:
            usuario = Usuario.objects.filter(pk=usuario_id, sede=sede).first()
            if usuario is None:
                return Response(
                    {'detail': 'Usuario no encontrado.'}, status=404,
                )
        return Response({
            'usuario': (
                {
                    'id': usuario.id,
                    'nombre_completo': f'{usuario.nombre} {usuario.apellido}',
                    'sede': usuario.sede.nombre if usuario.sede_id else None,
                }
                if usuario else None
            ),
            'kpis': resumen_kpis(usuario, sede),
        })


class KPIUsuariosView(APIView):
    """
    Vista por persona (CP-ADM-01): KPI de cada usuario activo de la sede.
    Devuelve los KPIs de todos los usuarios junto con sus datos de perfil.
    """
    permission_classes = [IsAuthenticated, IsAdmin]

    def get(self, request):
        sede = get_user_sede(request.user)
        if sede is None:
            return Response(
                {'detail': 'Su usuario no tiene una sede asignada.'},
                status=403,
            )
        return Response({
            'usuarios': kpis_por_usuario(sede),
        })
