"""
Consumers WebSocket — Grupo Norus.

CP-ALE-01: alertas y notificaciones en tiempo real.

Autenticación (obligatoria):
- El cliente envía su JWT access en la ruta: ws/notifications/<user_id>/?token=<JWT>.
- El token debe corresponder al <user_id> solicitado. Así un usuario no puede
  escuchar el canal de otro usuario (ni de otra sede).
- Payload saliente: {"type": ..., "data": {...}} — NotificationContext
  tolera ambos formatos (payload.data ? payload.data : payload).
"""
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from rest_framework_simplejwt.tokens import AccessToken

from apps.users.models import Usuario


class NotificationConsumer(AsyncJsonWebsocketConsumer):
    """Canal de notificaciones en vivo, uno por usuario."""

    async def connect(self):
        user = await self.get_user()
        if user is None or not user.is_authenticated:
            # user_id inválido o token inválido → rechazar silenciosamente.
            await self.close()
            return
        self.user = user
        self.group_name = f'notificaciones_{user.id}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        group = getattr(self, 'group_name', None)
        if group:
            await self.channel_layer.group_discard(group, self.channel_name)

    async def receive_json(self, content, **kwargs):
        """El cliente solo escucha; los mensajes entrantes se ignoran."""

    async def notificar(self, event):
        """Handler del grupo: reenvía la notificación al cliente."""
        payload = event.get('payload', event)
        await self.send_json(payload)

    @database_sync_to_async
    def get_user(self):
        """Autentica obligatoriamente con el JWT de la query string."""
        user_id = self.scope.get('url_route', {}).get('kwargs', {}).get('user_id')
        query = parse_qs(self.scope.get('query_string', b'').decode('utf-8'))
        token = (query.get('token') or [None])[0]
        if not token:
            return None
        try:
            access = AccessToken(token)
            token_user_id = access.payload.get('user_id')
        except Exception:
            return None
        # El token debe pertenecer al mismo usuario del canal solicitado.
        if not token_user_id or str(token_user_id) != str(user_id):
            return None
        try:
            return Usuario.objects.get(pk=token_user_id, is_active=True)
        except Usuario.DoesNotExist:
            return None
