from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("chatsettlement", "0003_settlementhistory_route_snapshots"),
    ]

    operations = [
        migrations.AddField(
            model_name="chatparticipant",
            name="was_force_kicked",
            field=models.BooleanField(default=False),
        ),
    ]
