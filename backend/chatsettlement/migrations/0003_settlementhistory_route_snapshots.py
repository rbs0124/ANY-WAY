from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("chatsettlement", "0002_chatroom_departed_at"),
    ]

    operations = [
        migrations.AddField(
            model_name="settlementhistory",
            name="departure_snapshot",
            field=models.CharField(blank=True, default="", max_length=50),
        ),
        migrations.AddField(
            model_name="settlementhistory",
            name="destination_snapshot",
            field=models.CharField(blank=True, default="", max_length=50),
        ),
    ]
