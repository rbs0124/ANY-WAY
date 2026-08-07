from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0004_set_existing_users_auth_true"),
    ]

    operations = [
        migrations.AddField(
            model_name="usernotificationsettings",
            name="allow_system",
            field=models.BooleanField(default=True),
        ),
    ]
