from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('rooms', '0008_checklist_cargo_y_validacion'),
    ]

    operations = [
        migrations.AddField(
            model_name='checklistcargo',
            name='habitacion',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='checklists_configuradas',
                to='rooms.habitacion',
            ),
        ),
    ]
