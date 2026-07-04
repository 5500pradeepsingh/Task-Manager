from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Notification, Todo


class UserSummarySerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "role")

    def get_role(self, obj):
        return "admin" if obj.is_staff else "user"


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "password")

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class TodoSerializer(serializers.ModelSerializer):
    owner = UserSummarySerializer(read_only=True)
    assignee = UserSummarySerializer(read_only=True)
    assignee_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source="assignee",
        write_only=True,
        required=False,
        allow_null=True,
    )
    attachment_url = serializers.SerializerMethodField()

    class Meta:
        model = Todo
        fields = (
            "id",
            "title",
            "description",
            "completed",
            "status",
            "priority",
            "due_date",
            "attachment",
            "attachment_url",
            "owner",
            "assignee",
            "assignee_id",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("completed", "owner", "created_at", "updated_at")

    def get_attachment_url(self, obj):
        request = self.context.get("request")
        if obj.attachment and request:
            return request.build_absolute_uri(obj.attachment.url)
        if obj.attachment:
            return obj.attachment.url
        return None

    def validate_assignee_id(self, value):
        request = self.context["request"]
        if request.user.is_staff:
            return value
        if value and value != request.user:
            raise serializers.ValidationError("Regular users can assign tasks only to themselves.")
        return value


class UserSerializer(UserSummarySerializer):
    class Meta(UserSummarySerializer.Meta):
        fields = UserSummarySerializer.Meta.fields


class NotificationSerializer(serializers.ModelSerializer):
    task_id = serializers.IntegerField(source="task.id", read_only=True)
    task_title = serializers.CharField(source="task.title", read_only=True)

    class Meta:
        model = Notification
        fields = ("id", "type", "title", "message", "is_read", "task_id", "task_title", "created_at")
