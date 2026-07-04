from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("todo", "0003_task_management_upgrade"),
    ]

    operations = [
        migrations.AlterModelOptions(
            name="todo",
            options={"ordering": ["-created_at"]},
        ),
    ]
