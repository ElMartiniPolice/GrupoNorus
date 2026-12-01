from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('rooms', '0007_iteminventario_repuesto_en_and_more'),
        ('users', '0002_supervisor'),
    ]

    operations = [
        migrations.AddField('cambioestadohabitacion', 'checklist', models.JSONField(blank=True, default=list)),
        migrations.AddField('cambioestadohabitacion', 'pendiente_validacion', models.BooleanField(default=False)),
        migrations.AddField('cambioestadohabitacion', 'validado_en', models.DateTimeField(blank=True, null=True)),
        migrations.AddField('cambioestadohabitacion', 'validado_por', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='cambios_estado_validados', to='users.usuario')),
        migrations.AlterField('habitacion', 'estado', models.CharField(choices=[('DISPONIBLE', 'Disponible'), ('OCUPADA', 'Ocupada'), ('SUCIA', 'Sucia'), ('LIMPIEZA', 'Limpieza'), ('MANTENCION', 'Mantención')], default='DISPONIBLE', max_length=20)),
        migrations.AlterField('cambioestadohabitacion', 'estado_anterior', models.CharField(choices=[('DISPONIBLE', 'Disponible'), ('OCUPADA', 'Ocupada'), ('SUCIA', 'Sucia'), ('LIMPIEZA', 'Limpieza'), ('MANTENCION', 'Mantención')], max_length=20)),
        migrations.AlterField('cambioestadohabitacion', 'estado_nuevo', models.CharField(choices=[('DISPONIBLE', 'Disponible'), ('OCUPADA', 'Ocupada'), ('SUCIA', 'Sucia'), ('LIMPIEZA', 'Limpieza'), ('MANTENCION', 'Mantención')], max_length=20)),
        migrations.CreateModel(
            name='ChecklistCargo',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('titulo', models.CharField(max_length=160)),
                ('activo', models.BooleanField(default=True)),
                ('orden', models.PositiveIntegerField(default=0)),
                ('cargo', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='checklists', to='users.rol')),
            ],
            options={'db_table': 'checklist_cargo', 'ordering': ['cargo__nombre', 'orden', 'id']},
        ),
    ]
