import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='TaxiPost',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('title', models.CharField(max_length=100)),
                ('departure', models.CharField(max_length=50)),
                ('destination', models.CharField(max_length=50)),
                ('boarding_time', models.DateTimeField()),
                ('current_members', models.IntegerField(default=1)),
                ('max_members', models.IntegerField(default=4)),
                ('status', models.CharField(choices=[('OPEN', '모집 중'), ('FULL', '모집 완료'), ('CLOSED', '탑승 완료')], default='OPEN', max_length=10)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('author', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='taxi_posts', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'ordering': ['boarding_time'],
            },
        ),
    ]
