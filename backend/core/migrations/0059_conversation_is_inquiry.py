from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0058_independent_class_groups'),
    ]

    operations = [
        migrations.AddField(
            model_name='conversation',
            name='is_inquiry',
            field=models.BooleanField(db_index=True, default=False),
        ),
    ]
