from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("posts", "0003_alter_post_chatroom"),
    ]

    operations = [
        migrations.AddField(
            model_name="post",
            name="departure_reminder_sent",
            field=models.BooleanField(default=False),
        ),
    ]
