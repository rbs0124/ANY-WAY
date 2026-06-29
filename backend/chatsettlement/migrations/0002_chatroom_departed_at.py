from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("chatsettlement", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="chatroom",
            name="departed_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
