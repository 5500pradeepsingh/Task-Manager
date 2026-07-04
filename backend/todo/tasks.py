import logging

from django.conf import settings
from celery import shared_task
from kombu.exceptions import KombuError
from django.utils import timezone

from .models import Notification, Todo


logger = logging.getLogger(__name__)


def _create_notifications(task, action):
    recipients = [user for user in {task.owner, task.assignee} if user]
    for user in recipients:
        Notification.objects.create(
            user=user,
            task=task,
            type=Notification.Type.ACTIVITY,
            title=f"Task {action}",
            message=f'"{task.title}" was {action}. Current status: {task.get_status_display()}.',
        )


@shared_task
def log_task_activity(task_id, action):
    try:
        task = Todo.objects.select_related("owner", "assignee").get(pk=task_id)
    except Todo.DoesNotExist:
        logger.warning("Task %s missing while trying to log %s action.", task_id, action)
        return

    logger.info(
        "Task %s was %s by %s and assigned to %s.",
        task.title,
        action,
        task.owner.username if task.owner else "unknown",
        task.assignee.username if task.assignee else "unassigned",
    )
    _create_notifications(task, action)


@shared_task
def create_overdue_task_reminders():
    today = timezone.localdate()
    overdue_tasks = Todo.objects.select_related("owner", "assignee").filter(
        due_date__lt=today,
        completed=False,
    )

    for task in overdue_tasks:
        recipients = [user for user in {task.owner, task.assignee} if user]
        for user in recipients:
            already_exists = Notification.objects.filter(
                user=user,
                task=task,
                type=Notification.Type.REMINDER,
                created_at__date=today,
            ).exists()
            if already_exists:
                continue

            Notification.objects.create(
                user=user,
                task=task,
                type=Notification.Type.REMINDER,
                title="Overdue task reminder",
                message=f'"{task.title}" is overdue. Due date was {task.due_date}.',
            )


def enqueue_task_activity(task_id, action):
    if not settings.CELERY_ENABLED:
        try:
            task = Todo.objects.select_related("owner", "assignee").get(pk=task_id)
        except Todo.DoesNotExist:
            logger.warning("Task %s missing while trying to create sync notification.", task_id)
            return
        _create_notifications(task, action)
        logger.info("Celery disabled; created sync notifications for task %s.", task_id)
        return

    try:
        log_task_activity.delay(task_id, action)
    except (OSError, KombuError) as exc:
        logger.warning(
            "Celery broker unavailable, skipping async activity log for task %s (%s).",
            task_id,
            exc,
        )
