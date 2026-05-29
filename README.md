# AutoContent.AI — AI Content Automation Platform

A multi-tenant SaaS platform that generates SEO-optimized blog posts, outreach emails, and LinkedIn content using Gemini AI — and distributes them across channels in a single click.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Spring Boot 3 (Java 17+) |
| Database | MySQL 8+ |
| Frontend | React 18 + Vite + Tailwind CSS |
| Auth | JWT (stateless, 10-year sessions) |
| AI | Google Gemini 1.5 Flash (via SuperAdmin UI) |
| Email | Zoho SMTP |
| Social | LinkedIn OAuth 2.0 |

---

## Prerequisites

Install these before cloning:

- **Java 17+** — [Download](https://adoptium.net/)
- **Maven 3.8+** — [Download](https://maven.apache.org/download.cgi) (add to PATH)
- **Node.js 18+** — [Download](https://nodejs.org/)
- **MySQL 8+** — [Download](https://dev.mysql.com/downloads/)

---

## Setup After Clone

### 1. Create MySQL Database

Open MySQL and run:
```sql
CREATE DATABASE ai_automation_db;
```

### 2. Update Database Credentials

Edit `java-backend/src/main/resources/application.properties` and update:
```properties
spring.datasource.username=root
spring.datasource.password=YOUR_MYSQL_PASSWORD
```

### 3. Start the Backend

```powershell
# Option A — PowerShell script (Windows)
.\start-backend.ps1

# Option B — Manual
cd java-backend
mvn spring-boot:run
```

Backend starts on **http://localhost:8000**

On first run, the app automatically seeds:
- All 3 roles (`ROLE_SUPER_ADMIN`, `ROLE_ENTERPRISE_ADMIN`, `ROLE_EMPLOYEE`)
- System enterprise
- SuperAdmin account
- AI model config entries (Gemini, OpenAI, Anthropic)

### 4. Start the Frontend

Open a new terminal:
```powershell
cd frontend
npm install
npm run dev
```

Frontend starts on **http://localhost:5173**

---

## Default Login

| Role | Username | Password |
|---|---|---|
| Super Admin | `superadmin` | `Admin@2026` |

---

## First-Time Configuration (SuperAdmin)

1. Login as `superadmin / Admin@2026`
2. Go to **AI Models** tab
3. Click **Connect** on Gemini → paste your API key from [aistudio.google.com](https://aistudio.google.com/)
4. Click **Set Active**
5. Go to **Enterprises** → create your first enterprise
6. Add employees from inside the enterprise

---

## Project Structure

```
AI Automation/
├── java-backend/
│   ├── src/main/java/com/aiautomation/contentautomator/
│   │   ├── config/          # Security, DB seeding, CORS
│   │   ├── controller/      # REST endpoints
│   │   ├── entity/          # JPA entities
│   │   ├── repository/      # Spring Data repositories
│   │   ├── security/        # JWT filter, UserPrincipal, TenantContext
│   │   └── service/         # Gemini, LinkedIn, email business logic
│   ├── src/main/resources/
│   │   └── application.properties
│   └── pom.xml
│
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── context/         # AuthContext (JWT session management)
│   │   ├── pages/           # Login, SuperAdmin, Enterprise, Employee dashboards
│   │   └── services/        # api.js (Axios + interceptors)
│   ├── package.json
│   └── vite.config.js
│
├── start-backend.ps1        # One-click backend start (Windows)
├── stop-backend.ps1         # Kill backend process on port 8000
└── kill-8000.ps1            # Free port 8000 if stuck
```

---

## Key Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/login` | Get JWT token |
| POST | `/api/auth/register-tenant` | Create enterprise (SuperAdmin only) |
| POST | `/api/auth/register-employee` | Add employee |
| POST | `/api/generate-content` | Run AI content pipeline |
| GET | `/api/history` | Fetch generation history |
| GET | `/api/overview` | Dashboard stats |
| GET | `/health` | Server health check |
| GET | `/api/superadmin/usage` | All enterprise usage (SuperAdmin only) |

---

## Multi-Tenant Architecture

- Every enterprise has a unique `tenantId`
- All DB queries are automatically filtered by `tenantId` via `TenantFilterAspect`
- JWT tokens carry `tenantId`, `userId`, and `roles` as claims
- SuperAdmin operates on `tenantId = "system"` with global visibility

---

## Notes

- **Gemini API key** is stored in DB (not in `application.properties`) — add it via SuperAdmin UI after first run
- **LinkedIn OAuth** credentials are in `application.properties` — update `linkedin.redirect.uri` if deploying to a different host
- This project is configured for **local development** — for production deployment, move secrets to environment variables
