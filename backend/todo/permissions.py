from rest_framework.permissions import BasePermission


class IsAdminOrTaskStakeholder(BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.user and request.user.is_staff:
            return True
        return obj.owner_id == request.user.id or obj.assignee_id == request.user.id
