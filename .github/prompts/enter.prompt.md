# Plan: Cost-Optimized Azure Deployment for ForeSight MVP

## TL;DR
Deploy ForeSight on Azure with $100 credit using a serverless/lightweight architecture: Static Web Apps for frontend (free tier), Container Instances for API with scheduled ML tasks (pay-per-second), PostgreSQL Flexible Server free tier, and Blob Storage. This approach costs ~$20-30/month for MVP scale, leaving $70+ credit as buffer.

---

## Deployment Architecture

### **Compute Layer** (API + ML Inference)
**Option A (Recommended for $100 budget): Azure Container Instances (ACI)**
- Deploy backend as containerized app running continuously
- Cost: ~$0.0000013/sec (~$40/month for 24/7 uptime) OR ~$8/month for development schedule (9am-6pm)
- Supports real-time ML workloads (broker network analysis)
- Set up Container Registry for image management
- Configure restart policy for resilience

**Option B (Alternative if always-on < 8 hours/day): Scheduled Container + Functions**
- Run ML inference in Azure Functions (consumption-based, pay-per-execution)
- Use Logic Apps to schedule broker network updates (daily batch)
- Cost: ~$0.20/million requests + storage (~$2-5/month for low volume)
- Less suitable because you said "real-time continuous" but worth noting

**Recommendation**: Go with Option A for 8-hour dev schedule first (ACI running 9am-6pm only) to extend credit lifespan, then evaluate scaling needs.

---

### **Database Layer**
**Primary: Azure Database for PostgreSQL - Flexible Server**
- Free tier: 12 months free (B1ms 1-core, 2GB RAM, 32GB storage) — covers your MVP
- After free tier: ~$32/month (acceptable cost)
- Best for: SQLAlchemy compatibility, connection pooling, managed backups
- Security: Private endpoint + firewall rules
- Backup: 7-day retention (free)
- Enable "auto-grow" for storage

**Why not Cosmos DB**: Too expensive for relational data at MVP scale (~$24/month minimum)

---

### **Frontend Layer**
**Azure Static Web Apps (Free Tier)**
- Free tier includes: Build, hosting, SSL, GitHub/Azure DevOps integration
- Deployment: Connect to GitHub repo, auto-deploy on push (React build)
- CDN: Built-in global distribution
- Auth: Integrate with Azure AD or keep managed by your backend JWT
- Cost: $0 (free tier) — plan to upgrade to Standard ($9/month) only when exceeding limits
- Limitations: 1 free app per Azure subscription (enough for MVP)

---

### **Storage Layer**
**Azure Blob Storage (Standard, Hot tier)**
- For file uploads (CSV forecasts, backtest data): `backend/uploads/`
- Cost: ~$0.18/GB/month for first 10GB (very cheap)
- Free tier alternative: 5GB free for 12 months (Storage Account free tier)
- Cache layer: Keep `backend/cache/` in same container vs separate consideration
- Lifecycle policy: Move old uploads to Cool tier after 90 days (5x cheaper)

---

### **Monitoring & Security** (Minimal cost)
**Application Insights (Optional)**
- Free tier: 5GB/month data ingestion
- Cost: ~$0 (free tier covers MVP)
- Tracks API errors, ML job failures, user analytics
- Recommendation: Enable initially to catch issues

**Azure Key Vault (for secrets)**
- Free tier: 16 operations/hour
- Cost: Negligible for MVP scale
- Use for: Database passwords, API keys, JWT secrets

**Network Security**
- Private endpoint between ACI and PostgreSQL: Free
- Application Gateway (WAF): Skip for MVP, use NSG rules instead (~$0)
- DDoS Protection: Use Standard Free tier

---

## Implementation Steps

### **Phase 1: Preparation (Day 1)**
1. Create Azure Resource Group: `foresight-rg`
2. Create Azure Container Registry (ACR): for Docker image storage
3. Create Storage Account: for Blob storage (uploads) + Static Web Apps
4. Create PostgreSQL Flexible Server instance
5. Create Key Vault: for secrets management

### **Phase 2: Database Setup (Day 1-2)**
6. Initialize PostgreSQL database schema (migrate from SQLite)
   - Update `backend/database.py` to use PostgreSQL connection string (from env var)
   - Run SQLAlchemy migrations: `alembic upgrade head`
7. Test connection pooling from local machine
8. Configure firewall rules: Allow ACI subnet + local IP for testing
9. Set up automated daily backups (7-day retention)

### **Phase 3: Backend Containerization (Day 2-3)**
10. Create Dockerfile for FastAPI backend
    - Base image: `python:3.13-slim`
    - Install dependencies from requirements.txt (including TA-Lib wheel)
    - Expose port 8000
    - Health check endpoint: `GET /health`
11. Build Docker image: `docker build -t foresight-backend:latest .`
12. Push to ACR: `az acr build --registry <registry-name> -f Dockerfile .`
13. Create Azure Container Instance
    - Image: Pull from ACR
    - CPU: 1 vCPU, Memory: 1GB (MVP sufficient)
    - Restart policy: Always (resilience)
    - Environment variables: `DATABASE_URL`, `GROQ_API_KEY`, `JWT_SECRET`, etc.
    - Port: 8000 (public IP assigned)

### **Phase 4: ML Pipeline Scheduling (Day 3)**
14. Set up Azure Container Instances scheduled task for broker network analysis
    - Create separate container for batch ML jobs (daily 1am UTC)
    - OR: Keep in main API, trigger via `/force-broker-sync` endpoint (simpler for MVP)
    - Recommendation: Keep in main container initially, extract later if needed

### **Phase 5: Frontend Deployment (Day 4)**
15. Configure Static Web Apps
    - Build: `npm run build` (output: `dist/`)
    - Build timeout: 10 minutes
    - GitHub integration: Auto-deploy on `main` branch push
16. Update frontend `.env` to point to backend public IP/domain
    - `REACT_APP_API_URL=https://<aci-public-ip>:8000`
17. Deploy React app: Push to GitHub main branch

### **Phase 6: Security Hardening (Day 4-5)**
18. Configure CORS in FastAPI: Allow Static Web Apps domain only
19. Set up SSL/TLS:
    - Static Web Apps: Automatic Azure-managed cert
    - ACI: Use Azure App Gateway with SSL termination (or self-signed for MVP, then upgrade)
20. Enable managed identities for ACI → PostgreSQL auth (no password in env vars)
21. Configure NSG (Network Security Group): Restrict inbound to port 8000, restrict egress to needed APIs
22. Enable Key Vault access from ACI: Managed identity permissions

### **Phase 7: Testing & Optimization (Day 5-6)**
23. End-to-end tests:
    - User signup/login → JWT token flow
    - File upload → stored in Blob Storage
    - Forecast API → ML inference completes
    - Broker network graph → NetworkX computation
24. Load testing: Simulate 10-100 concurrent users (low traffic expected)
25. Cost monitoring: Check Azure Cost Management dashboard, estimate monthly burn
26. Performance baselines: API response times, ML inference latency

### **Phase 8: Production Launch Checklist (Day 7)**
27. Enable Azure Advisor for cost recommendations
28. Configure alerts: CPU > 80%, database connections > 80%, failed health checks
29. Set up automated backups: PostgreSQL daily (7-day retention)
30. Document: Connection strings, secrets in Key Vault, deployment procedure
31. Create runbook: How to restart ACI, scale database, check logs

---

## Relevant Files to Modify

### Backend
- `backend/main.py` — Add health check endpoint, configure CORS with env var
- `backend/database.py` — Update connection pooling for PostgreSQL, env var for DATABASE_URL
- `backend/requirements.txt` — Add `psycopg2-binary` for PostgreSQL adapter
- Create: `Dockerfile` — FastAPI containerization

### Frontend
- `frontend/.env` — Update API_URL to ACI public IP/domain
- `frontend/package.json` — Ensure build script targets `dist/` for Static Web Apps
- Create: `staticwebapp.config.json` — Configuration for routing (SPA fallback to index.html)

### DevOps (Create new)
- `.github/workflows/build-deploy.yml` — CI/CD pipeline (optional: auto-build Docker image on push)
- `docker-compose.yml` — Local dev environment (optional but recommended)

---

## Cost Breakdown

| Service | Tier | Monthly Cost | Notes |
|---------|------|--------------|-------|
| Static Web Apps | Free | $0 | Frontend hosting |
| Container Instances | Pay-per-second | $8-40/month | Depends on runtime (8h/day = $8; 24/7 = $40) |
| PostgreSQL Flexible | Free12mo, then B1ms | $0 (12mo) then $32/mo | Includes 32GB storage, backups |
| Blob Storage | Hot, <10GB | $0.18 | Lifecycle policy: move to Cool after 90d |
| Key Vault | Standard | Negligible | ~$0.03/10k operations |
| Application Insights | Free tier | $0 | 5GB/month included |
| **TOTAL** | | **~$8-40/month** | **Budget: $100 credit = 2.5-12 months runway** |

**Remaining from $100 credit**: $60-92/month buffer for scaling, unexpected costs, or Azure support.

---

## Verification Steps

1. **Connectivity Test** → SSH into ACI, verify `psql` connection to PostgreSQL works
2. **API Health** → `curl https://<aci-ip>:8000/health` returns 200
3. **Frontend Access** → Open Static Web Apps URL, verify React app loads
4. **Auth Flow** → Sign up → Google OAuth → JWT token returned
5. **File Upload** → POST CSV to `/forecast/upload` → Blob Storage object created
6. **ML Inference** → GET `/forecast/forecast?ticker=NABIL` → Time-series forecast returned
7. **Broker Network** → GET `/broker_network/graph` → NetworkX graph computation completes
8. **Cost Monitoring** → Azure Cost Management shows <$40/month

---

## Security Checklist

- [ ] CORS configured (only Static Web Apps domain)
- [ ] Database credentials in Key Vault, not env vars
- [ ] Managed identities for ACI → PostgreSQL
- [ ] NSG rules: Restrict port 8000 to necessary sources
- [ ] SSL/TLS enforced (Azure managed cert for web app, upgrade ACI later)
- [ ] Rate limiting on API endpoints (prevent abuse)
- [ ] OWASP Top 10 review: SQL injection (prepared statements ✓), auth (JWT ✓), CORS ✓
- [ ] Backup retention: 7 days (acceptable for MVP)
- [ ] Secrets rotation: Set reminder for JWT key refresh every 90 days

---

## Further Considerations

### 1. **Always-on vs Scheduled Compute**
   - **Current plan**: ACI running 24/7 OR on-demand (8h/day)
   - **Decision needed**: Do you need 24/7 uptime or can API sleep outside business hours? 
   - Recommendation: Start with 8h/day (9am-6pm) to conserve credit. If users need 24/7, upgrade to paid tier.

### 2. **Real-time vs Batch ML Processing**
   - **Current blocker**: You selected "real-time continuous" but broker network analysis is batch work (daily floorsheet updates)
   - **Decision needed**: Does "real-time" mean "API responds immediately" (fine, ACI handles this) OR "ML models update continuously"?
   - Recommendation: Clarify with team. If daily batch is sufficient, use Container Instances scheduled tasks instead of always-on.

### 3. **Domain & SSL**
   - **Current plan**: Public IP for ACI (free)
   - **Alternative**: Azure App Gateway with custom domain ($18/month) — adds cost but better for production
   - Recommendation: MVP uses public IP + self-signed cert, upgrade if needed.

### 4. **Database Backup Strategy**
   - **Current plan**: Azure-managed 7-day retention (free)
   - **Risk**: User-uploaded files in Blob Storage are not versioned
   - Recommendation: Enable Azure Blob Storage soft delete (free, 7-day recovery)

### 5. **Scaling Path**
   - **If traffic grows Beyond MVP**: Upgrade ACI to larger instance ($50-200/month) OR migrate to Azure App Service with auto-scale ($13-50/month)
   - **If ML inference becomes bottleneck**: Split to dedicated compute pool or Azure Functions (consumption-based)
   - Budget path: $100 credit → core MVP → $500/month → scale as needed
