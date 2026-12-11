"""
Permisos por rol y área — Grupo Norus.

Roles: ADMINISTRADOR, OPERARIO, RECEPCION, SUPERVISOR
Áreas: RECEPCION, MANTENCION, HOUSEKEEPING

Implementa el control de acceso basado en roles del caso CP-DP-02:
cada usuario solo accede a la información de su área operativa.
"""
from rest_framework.permissions import BasePermission

# ------------------------- Helpers de rol -------------------------


def is_admin(user):
    return bool(user and user.is_authenticated and user.rol and user.rol.nombre == 'ADMINISTRADOR')


def is_recepcion(user):
    return bool(
        user and user.is_authenticated and user.rol
        and user.rol.nombre in ('RECEPCION', 'SUPERVISOR')
    )


def is_supervisor(user):
    return bool(
        user and user.is_authenticated and user.rol
        and user.rol.nombre == 'SUPERVISOR'
    )


def is_operario(user):
    return bool(user and user.is_authenticated and user.rol and user.rol.nombre == 'OPERARIO')


# ------------------------- Helpers de sede -------------------------


def get_user_sede(user):
    """Sede activa del usuario autenticado (o None si no tiene sede)."""
    if not (user and getattr(user, 'is_authenticated', False)):
        return None
    return getattr(user, 'sede', None)


def filter_by_sede(queryset, user, field='sede'):
    """
    Restringe un queryset a la sede del usuario.

    Si el usuario no tiene sede, no puede ver ningún registro
    (aislamiento estricto entre sedes).
    """
    sede = get_user_sede(user)
    if sede is None:
        return queryset.none()
    return queryset.filter(**{field: sede})


def belongs_to_sede(user, obj, field='sede'):
    """True si `obj` pertenece a la misma sede que el usuario."""
    sede = get_user_sede(user)
    if sede is None or obj is None:
        return False
    return getattr(obj, field, None) == sede or getattr(obj, f'{field}_id', None) == sede.id


def coordinadores_de_sede(user):
    """Usuarios coordinadores (admin/recepción/supervisor) de la sede del usuario."""
    from apps.users.models import Usuario

    sede = get_user_sede(user)
    if sede is None:
        return Usuario.objects.none()
    return Usuario.objects.filter(
        is_active=True,
        sede=sede,
        rol__nombre__in=['ADMINISTRADOR', 'RECEPCION', 'SUPERVISOR'],
    )


# ------------------------- Permisos -------------------------


class IsAdmin(BasePermission):
    """Solo administradores (gestión de usuarios, KPIs, configuración)."""

    message = 'Se requiere rol ADMINISTRADOR.'

    def has_permission(self, request, view):
        return is_admin(request.user)


class IsRecepcion(BasePermission):
    """Recepción y supervisión (check-in, check-out, monitoreo)."""

    message = 'Se requiere rol RECEPCION.'

    def has_permission(self, request, view):
        return is_recepcion(request.user)


class IsAdminOrRecepcion(BasePermission):
    """Administradores, recepción o supervisión."""

    message = 'Se requiere rol ADMINISTRADOR o RECEPCION.'

    def has_permission(self, request, view):
        return is_admin(request.user) or is_recepcion(request.user)


class IsAdminOrSupervisor(BasePermission):
    """Administradores o supervisores para asignaciones de habitaciones."""

    message = 'Se requiere rol ADMINISTRADOR o SUPERVISOR.'

    def has_permission(self, request, view):
        return is_admin(request.user) or is_supervisor(request.user)


class IsOwnerOrAdmin(BasePermission):
    """
    CP-DP-02: el operario solo ve/modifica sus propias tareas e incidencias;
    el administrador accede a todo.
    """

    message = 'No tiene permiso sobre este recurso.'

    def has_object_permission(self, request, view, obj):
        if is_admin(request.user):
            return True
        asignado = getattr(obj, 'asignado_a', None) or getattr(obj, 'reportado_por', None)
        return asignado == request.user


class SameAreaOrAdmin(BasePermission):
    """El usuario solo accede a recursos de su propia área (salvo admin)."""

    message = 'No tiene permiso sobre recursos de otra área.'

    def has_object_permission(self, request, view, obj):
        if is_admin(request.user):
            return True
        user_area = getattr(request.user, 'area', None)
        obj_area = getattr(obj, 'area', None)
        return user_area is not None and obj_area is not None and user_area == obj_area
