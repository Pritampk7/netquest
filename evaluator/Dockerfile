FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /opt/netquest
COPY runner.py /opt/netquest/runner.py
USER 65534:65534
ENTRYPOINT ["python", "-I", "/opt/netquest/runner.py"]
