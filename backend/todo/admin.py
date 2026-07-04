from django.contrib import admin

from .models import Notification, Todo


@admin.register(Todo)
class TodoAdmin(admin.ModelAdmin):
    list_display = ("title", "status", "priority", "completed", "owner", "assignee", "due_date", "updated_at")
    list_filter = ("status", "priority", "completed")
    search_fields = ("title", "description", "owner__username", "assignee__username")


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("title", "type", "user", "task", "is_read", "created_at")
    list_filter = ("type", "is_read", "created_at")
    search_fields = ("title", "message", "user__username", "task__title")
