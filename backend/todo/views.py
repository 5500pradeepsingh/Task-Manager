from django.contrib.auth.models import User
from django.db.models import Q
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Notification, Todo
from .permissions import IsAdminOrTaskStakeholder
from .serializers import NotificationSerializer, RegisterSerializer, TodoSerializer, UserSerializer
from .tasks import enqueue_task_activity


@extend_schema_view(
    list=extend_schema(summary="List tasks"),
    create=extend_schema(summary="Create task"),
    retrieve=extend_schema(summary="Retrieve task"),
    update=extend_schema(summary="Update task"),
    partial_update=extend_schema(summary="Partially update task"),
    destroy=extend_schema(summary="Delete task"),
)
class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TodoSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminOrTaskStakeholder]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filterset_fields = ["status", "priority", "completed", "assignee"]
    search_fields = ["title", "description", "owner__username", "assignee__username"]
    ordering_fields = ["created_at", "updated_at", "due_date", "priority", "status"]
    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = Todo.objects.select_related("owner", "assignee")
        user = self.request.user
        if user.is_staff:
            return queryset
        return queryset.filter(Q(owner=user) | Q(assignee=user)).distinct()

    def perform_create(self, serializer):
        assignee = serializer.validated_data.get("assignee")
        if not self.request.user.is_staff:
            assignee = self.request.user

        task = serializer.save(owner=self.request.user, assignee=assignee or self.request.user)
        enqueue_task_activity(task.id, "created")

    def perform_update(self, serializer):
        task = serializer.save()
        enqueue_task_activity(task.id, "updated")


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(request=RegisterSerializer, responses=RegisterSerializer)
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(RegisterSerializer(user).data, status=status.HTTP_201_CREATED)


class CurrentUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class UserViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAdminUser]
    pagination_class = None
    queryset = User.objects.all().order_by("username")


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user).select_related("task")

    @action(detail=True, methods=["post"])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save(update_fields=["is_read"])
        return Response(NotificationSerializer(notification).data)
