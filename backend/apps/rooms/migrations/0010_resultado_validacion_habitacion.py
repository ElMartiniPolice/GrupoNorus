from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('rooms', '0009_checklistcargo_habitacion'),
    ]

    operations = [
        migrations.AddField(
            model_name='cambioestadohabitacion',
            name='resultado_validacion',
            field=models.CharField(
                blank=True,
                choices=[('APROBADA', 'Aprobada'), ('RECHAZADA', 'Rechazada')],
                max_length=12,
                null=True,
            ),
        ),
        migrations.AddField(
            model_name='cambioestadohabitacion',
            name='observacion_validacion',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
    ]
