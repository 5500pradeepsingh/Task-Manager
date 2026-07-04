import tempfile

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from .models import Notification, Todo
from .tasks import create_overdue_task_reminders


@override_settings(MEDIA_ROOT=tempfile.gettempdir(), CELERY_TASK_ALWAYS_EAGER=True, CELERY_ENABLED=False)
class TodoApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(username="admin", password="Password123", is_staff=True)
        self.user = User.objects.create_user(username="member", password="Password123")
        self.other_user = User.objects.create_user(username="other", password="Password123")

        self.admin_task = Todo.objects.create(
            title="Admin task",
            description="Platform task",
            status=Todo.Status.TODO,
            priority=Todo.Priority.HIGH,
            owner=self.admin,
            assignee=self.user,
        )
        self.user_task = Todo.objects.create(
            title="Member task",
            description="Personal task",
            status=Todo.Status.IN_PROGRESS,
            priority=Todo.Priority.MEDIUM,
            owner=self.user,
            assignee=self.user,
        )

    def authenticate(self, username, password):
        response = self.client.post(
            "/api/auth/login/",
            {"username": username, "password": password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")

    def test_register_user(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "newmember",
                "email": "newmember@example.com",
                "password": "Password123",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(User.objects.filter(username="newmember").exists())

    def test_regular_user_only_sees_owned_or_assigned_tasks(self):
        self.authenticate("member", "Password123")
        Todo.objects.create(
            title="Hidden task",
            description="Should not be visible",
            owner=self.other_user,
            assignee=self.other_user,
        )

        response = self.client.get("/api/tasks/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)

    def test_admin_can_filter_tasks(self):
        self.authenticate("admin", "Password123")
        response = self.client.get("/api/tasks/?status=todo&search=Admin")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["title"], "Admin task")

    def test_user_cannot_assign_task_to_other_user(self):
        self.authenticate("member", "Password123")
        response = self.client.post(
            "/api/tasks/",
            {
                "title": "Improper assignment",
                "description": "Nope",
                "assignee_id": self.other_user.id,
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_file_upload_when_creating_task(self):
        self.authenticate("admin", "Password123")
        upload = SimpleUploadedFile("notes.txt", b"task attachment", content_type="text/plain")

        response = self.client.post(
            "/api/tasks/",
            {
                "title": "Task with attachment",
                "description": "Includes file",
                "status": Todo.Status.DONE,
                "priority": Todo.Priority.LOW,
                "assignee_id": self.user.id,
                "attachment": upload,
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        task = Todo.objects.get(title="Task with attachment")
        self.assertTrue(task.completed)
        self.assertTrue(task.attachment.name)

    def test_notification_created_on_task_create(self):
        self.authenticate("member", "Password123")
        response = self.client.post(
            "/api/tasks/",
            {
                "title": "Needs attention",
                "description": "Create notification",
                "status": Todo.Status.TODO,
                "priority": Todo.Priority.MEDIUM,
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Notification.objects.filter(task__title="Needs attention", user=self.user).exists())

    def test_mark_notification_as_read(self):
        notification = Notification.objects.create(
            user=self.user,
            task=self.user_task,
            type=Notification.Type.ACTIVITY,
            title="Task updated",
            message="Read me",
        )
        self.authenticate("member", "Password123")
        response = self.client.post(f"/api/notifications/{notification.id}/mark_read/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        notification.refresh_from_db()
        self.assertTrue(notification.is_read)

    def test_overdue_reminder_created_once_per_user_per_day(self):
        overdue_task = Todo.objects.create(
            title="Past due task",
            description="Needs reminder",
            due_date=timezone.localdate() - timezone.timedelta(days=1),
            owner=self.admin,
            assignee=self.user,
        )

        create_overdue_task_reminders()
        create_overdue_task_reminders()

        reminders = Notification.objects.filter(task=overdue_task, type=Notification.Type.REMINDER)
        self.assertEqual(reminders.count(), 2)
        self.assertTrue(reminders.filter(user=self.admin).exists())
        self.assertTrue(reminders.filter(user=self.user).exists())
