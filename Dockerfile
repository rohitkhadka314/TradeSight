# ─────────────────────────────────────────────────────────────────────────────
# Stage 1: Builder — compile TA-Lib from source and install Python dependencies
# ─────────────────────────────────────────────────────────────────────────────
FROM python:3.11-slim AS builder

# Install build tools + TA-Lib C library dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    wget \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Compile TA-Lib C library from source (required for the Python binding)
WORKDIR /tmp
RUN wget --no-verbose https://prdownloads.sourceforge.net/ta-lib/ta-lib-0.4.0-src.tar.gz \
    && tar -xzf ta-lib-0.4.0-src.tar.gz \
    && cd ta-lib \
    && ./configure --prefix=/usr/local \
    && make \
    && make install \
    && cd .. && rm -rf ta-lib ta-lib-0.4.0-src.tar.gz

# Install Python dependencies into a virtual environment
WORKDIR /install
COPY requirements.txt .

# Remove the Windows-only TA-Lib wheel line; install the rest cleanly
RUN pip install --upgrade pip \
    && pip install --no-cache-dir --prefix=/install/packages -r requirements.txt

# ─────────────────────────────────────────────────────────────────────────────
# Stage 2: Runtime — lean image with only what is needed to run the app
# ─────────────────────────────────────────────────────────────────────────────
FROM python:3.11-slim AS runtime

# Runtime TA-Lib shared libraries
COPY --from=builder /usr/local/lib/libta_lib* /usr/local/lib/
COPY --from=builder /usr/local/include/ta-lib /usr/local/include/ta-lib/
RUN ldconfig

# Copy installed Python packages from builder
COPY --from=builder /install/packages /usr/local

# App source
WORKDIR /app
COPY backend/ ./backend/
COPY floorsheet_data.csv .

# Health check — Azure App Service probes /health
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"

# Expose the port Azure App Service expects
EXPOSE 8000

# Run with Uvicorn — increased to 4 workers for parallelism
CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
