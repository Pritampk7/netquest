from django.urls import path
from . import views

urlpatterns = [
    path("health/", views.health, name="health"),
    path("auth/csrf/", views.csrf_token, name="auth-csrf"),
    path("auth/me/", views.auth_me, name="auth-me"),
    path("auth/register/", views.register, name="auth-register"),
    path("auth/login/", views.login_view, name="auth-login"),
    path("auth/logout/", views.logout_view, name="auth-logout"),
    path("dashboard/", views.dashboard, name="dashboard"),
    path("missions/<slug:slug>/", views.mission_detail, name="mission-detail"),
    path("missions/<slug:slug>/submit/", views.submit_mission, name="mission-submit"),
    path("missions/<slug:slug>/mentor/", views.mission_mentor, name="mission-mentor"),
    path("submissions/<int:submission_id>/", views.submission_status, name="submission-status"),
    path("git/progress/", views.git_progress, name="git-progress"),
    path("git/complete/", views.git_complete, name="git-complete"),
]
