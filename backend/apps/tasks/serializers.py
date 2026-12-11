"""
Serializadores de tareas — Grupo Norus.

Contrato de API (según las pantallas del frontend):
- FKs anidadas en lectura: habitacion → {id, numero};
  asignado_a → {id, nombre, apellido, rut}.
- Escritura con IDs planos (ChipSelect keyBy="id").
- Historial con campos canónicos: estado_nuevo, fecha, usuario.
"""
from rest_framework import serializers

from apps.core.fields import NestedPKRelatedField
from apps.core.permissions import get_user_sede
from apps.rooms.models import Habitacion
from apps.rooms.serializers import HabitacionMiniSerializer
from apps.users.models import Usuario
from apps.users.serializers import SedeMiniSerializer, UsuarioMiniSerializer

from .models import AsignacionTarea, HistorialEstadoTarea


class AsignacionTareaSerializer(serializers.ModelSerializer):
    sede = SedeMiniSerializer(read_only=True)
    habitacion = NestedPKRelatedField(
        queryset=Habitacion.objects.all(),
        serializer_class=HabitacionMiniSerializer,
        required=False,
        allow_null=True,
    )
    asignado_a = NestedPKRelatedField(
        queryset=Usuario.objects.all(),
        serializer_class=UsuarioMiniSerializer,
    )

    class Meta:
        model = AsignacionTarea
        fields = [
            'id', 'sede', 'titulo', 'descripcion', 'habitacion', 'asignado_a',
            'prioridad', 'estado', 'creada_en',
        ]
        read_only_fields = ['creada_en']

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get('request')
        sede = get_user_sede(request.user) if request else None
        self.fields['habitacion'].queryset = (
            Habitacion.objects.filter(sede=sede)
            if sede else Habitacion.objects.none()
        )
        self.fields['asignado_a'].queryset = (
            Usuario.objects.filter(sede=sede, is_active=True)
            if sede else Usuario.objects.none()
        )

    def validate(self, attrs):
        habitacion = attrs.get('habitacion', getattr(self.instance, 'habitacion', None))
        asignado = attrs.get('asignado_a', getattr(self.instance, 'asignado_a', None))
        if habitacion and asignado and habitacion.sede_id != asignado.sede_id:
            raise serializers.ValidationError(
                'La habitación y el responsable deben pertenecer a la misma sede.'
            )
        return attrs


class HistorialEstadoTareaSerializer(serializers.ModelSerializer):
    usuario = UsuarioMiniSerializer(read_only=True)

    class Meta:
        model = HistorialEstadoTarea
        fields = ['estado_nuevo', 'fecha', 'usuario']
