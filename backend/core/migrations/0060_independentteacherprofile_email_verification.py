from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0059_conversation_is_inquiry'),
    ]

    operations = [
        migrations.AddField(
            model_name='independentteacherprofile',
            name='email_verification_code',
            field=models.CharField(blank=True, default='', max_length=12),
        ),
        migrations.AddField(
            model_name='independentteacherprofile',
            name='email_verification_sent_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='independentteacherprofile',
            name='email_verified',
            field=models.BooleanField(default=True),
        ),
    ]
