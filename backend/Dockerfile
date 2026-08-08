FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    WEB_CONCURRENCY=2

WORKDIR /app

COPY requirements.txt .
RUN python -m pip install --upgrade pip \
    && (python -m pip install --no-cache-dir -r requirements.txt \
    || python -m pip install --no-cache-dir --index-url https://pypi.tuna.tsinghua.edu.cn/simple -r requirements.txt \
    || python -m pip install --no-cache-dir --index-url https://mirrors.aliyun.com/pypi/simple -r requirements.txt)

COPY app ./app

EXPOSE 8000

# Production: gunicorn + UvicornWorker. Override WEB_CONCURRENCY for more workers.
# Keep worker count modest for SSE / long LLM streams (proxy_read_timeout ≥ 120s).
CMD ["sh", "-c", "gunicorn app.main:app -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000 -w ${WEB_CONCURRENCY:-2} --timeout 120 --graceful-timeout 30"]
