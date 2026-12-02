from django.contrib import admin
from django.urls import include, path, re_path

from learning.views import spa_index

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("learning.urls")),
    # Everything else is the single-page app (served from the built frontend).
    re_path(r"^.*$", spa_index),
]
