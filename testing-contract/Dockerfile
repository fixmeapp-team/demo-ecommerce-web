FROM python:3.13-slim

WORKDIR /workspace/testing-contract
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

# Any user may run it, and nothing is written into the mounted repository.
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HYPOTHESIS_STORAGE_DIRECTORY=/tmp/hypothesis

CMD ["pytest"]
