"""
Admin de habitaciones y estadías — Grupo Norus.
"""
from django.contrib import admin

from .models import (
    ChecklistCargo,
    Habitacion,
    ItemInventario,
    PlantillaInventario,
    RegistroEstadia,
    TipoHabitacion,
)


@admin.register(TipoHabitacion)
class TipoHabitacionAdmin(admin.ModelAdmin):
    list_display = ('id', 'nombre')
    search_fields = ('nombre',)


@admin.register(ChecklistCargo)
class ChecklistCargoAdmin(admin.ModelAdmin):
    list_display = ('id', 'sede', 'cargo', 'habitacion', 'titulo', 'activo', 'orden')
    list_filter = ('sede', 'cargo', 'activo')
    search_fields = ('titulo',)


@admin.register(PlantillaInventario)
class PlantillaInventarioAdmin(admin.ModelAdmin):
    list_display = ('id', 'sede', 'tipo_habitacion', 'nombre', 'categoria', 'cantidad')
    list_filter = ('sede', 'tipo_habitacion', 'categoria')
    search_fields = ('nombre', 'tipo_habitacion__nombre')


@admin.register(Habitacion)
class HabitacionAdmin(admin.ModelAdmin):
    list_display = ('id', 'sede', 'numero', 'tipo', 'estado', 'asignada_a')
    list_filter = ('sede', 'estado', 'tipo')
    search_fields = ('numero',)


@admin.register(RegistroEstadia)
class RegistroEstadiaAdmin(admin.ModelAdmin):
    list_display = ('id', 'habitacion', 'huesped', 'llegada', 'salida', 'conflicto')
    list_filter = ('habitacion__sede', 'conflicto')
    search_fields = ('huesped',)


@admin.register(ItemInventario)
class ItemInventarioAdmin(admin.ModelAdmin):
    list_display = (
        'id', 'habitacion', 'nombre', 'categoria',
        'cantidad_actual', 'cantidad_esperada', 'estado',
        'solicitado_por', 'solicitado_en',
    )
    list_filter = ('habitacion__sede', 'estado', 'categoria', 'habitacion')
    search_fields = ('nombre', 'habitacion__numero')

