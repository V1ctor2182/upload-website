# System Architecture
## Wearable Data Collection Platform

**Version:** 1.0
**Last Updated:** December 10, 2025
**Status:** MVP Architecture

---

## Table of Contents

1. [Overview](#overview)
2. [System Architecture Diagram](#system-architecture-diagram)
3. [Component Breakdown](#component-breakdown)
4. [Technology Stack](#technology-stack)
5. [Data Flow](#data-flow)
6. [Security Architecture](#security-architecture)
7. [Deployment Architecture](#deployment-architecture)
8. [Scalability Considerations](#scalability-considerations)

---

## Overview

The Wearable Data Collection Platform is a full-stack web application that aggregates health data from multiple wearable devices through OAuth APIs and manual file uploads, providing users with a unified dashboard and data export capabilities.

### Key Architectural Goals

- **Modularity:** Separate frontend, backend, and data layers
- **Extensibility:** Easy to add new device parsers
- **Reliability:** Async processing for uploads, error recovery
- **Security:** Encrypted OAuth tokens, secure file handling
- **Performance:** Optimized database queries, efficient parsing

---

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              USER INTERFACE                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                        FRONTEND (Next.js)                           │   │
│  │  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐  ┌──────────────┐  │   │
│  │  │Landing │  │ Device │  │ OAuth  │  │ Upload │  │  Dashboard   │  │   │
│  │  │  Page  │  │ Select │  │  Flow  │  │  Flow  │  │   & Charts   │  │   │
│  │  └────────┘  └────────┘  └────────┘  └────────┘  └──────────────┘  │   │
│  │                                                                      │   │
│  │  Technologies: React, TypeScript, Tailwind CSS, NextAuth.js         │   │
│  └──────────────────────────────────┬───────────────────────────────────┘   │
│                                     │                                       │
│                          HTTPS (API Calls)                                  │
│                                     │                                       │
└─────────────────────────────────────┼───────────────────────────────────────┘
                                      │
┌─────────────────────────────────────┼───────────────────────────────────────┐
│                              BACKEND API LAYER                               │
├─────────────────────────────────────┼───────────────────────────────────────┤
│                                     ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    API SERVER (Node.js + Express)                   │   │
│  │                                                                      │   │
│  │  ┌────────────────┐  ┌────────────────┐  ┌────────────────────┐    │   │
│  │  │  Auth Routes   │  │  OAuth Routes  │  │   Upload Routes    │    │   │
│  │  │  /auth/*       │  │  /oauth/*      │  │   /upload          │    │   │
│  │  └────────┬───────┘  └────────┬───────┘  └──────────┬─────────┘    │   │
│  │           │                   │                      │               │   │
│  │           ▼                   ▼                      ▼               │   │
│  │  ┌────────────────┐  ┌────────────────┐  ┌────────────────────┐    │   │
│  │  │ Auth Service   │  │ OAuth Service  │  │  Upload Service    │    │   │
│  │  │ - JWT gen      │  │ - Token mgmt   │  │  - File validation │    │   │
│  │  │ - Password     │  │ - API calls    │  │  - Queue jobs      │    │   │
│  │  └────────────────┘  └────────┬───────┘  └──────────┬─────────┘    │   │
│  │                               │                      │               │   │
│  │                               ▼                      ▼               │   │
│  │  ┌─────────────────────────────────────────────────────────────┐    │   │
│  │  │                  DATA NORMALIZATION LAYER                   │    │   │
│  │  │  - Transform device-specific formats to unified schema      │    │   │
│  │  └──────────────────────────────┬──────────────────────────────┘    │   │
│  │                                 │                                    │   │
│  │  ┌─────────────────┐  ┌────────────────┐  ┌──────────────────┐     │   │
│  │  │  Data Routes    │  │ Export Routes  │  │  Device Routes   │     │   │
│  │  │  /data/*        │  │ /export/*      │  │  /devices        │     │   │
│  │  └─────────────────┘  └────────────────┘  └──────────────────┘     │   │
│  └──────────────────────────────────┬──────────────────────────────────┘   │
│                                     │                                       │
└─────────────────────────────────────┼───────────────────────────────────────┘
                                      │
┌─────────────────────────────────────┼───────────────────────────────────────┐
│                              PARSER LAYER                                    │
├─────────────────────────────────────┼───────────────────────────────────────┤
│                                     ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                        FILE PARSERS (Async Jobs)                    │   │
│  │                                                                      │   │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────────────┐   │   │
│  │  │ Apple Parser  │  │ Garmin Parser │  │  Samsung Parser       │   │   │
│  │  │ - ZIP extract │  │ - FIT decode  │  │  - ZIP extract        │   │   │
│  │  │ - XML parse   │  │ - Data map    │  │  - Multi-CSV parse    │   │   │
│  │  └───────────────┘  └───────────────┘  └───────────────────────┘   │   │
│  │                                                                      │   │
│  │  ┌───────────────┐  ┌───────────────────────────────────────────┐  │   │
│  │  │ Polar Parser  │  │        Suunto Parser                      │  │   │
│  │  │ - CSV/TCX     │  │        - CSV/GPX                          │  │   │
│  │  └───────────────┘  └───────────────────────────────────────────┘  │   │
│  │                                                                      │   │
│  │  Technologies: Node.js workers, fast-xml-parser, csv-parser         │   │
│  └──────────────────────────────────┬──────────────────────────────────┘   │
│                                     │                                       │
└─────────────────────────────────────┼───────────────────────────────────────┘
                                      │
┌─────────────────────────────────────┼───────────────────────────────────────┐
│                              DATA LAYER                                      │
├─────────────────────────────────────┼───────────────────────────────────────┤
│                                     ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                     POSTGRESQL DATABASE                             │   │
│  │                                                                      │   │
│  │  ┌──────────┐ ┌──────────────┐ ┌────────────┐ ┌──────────────────┐ │   │
│  │  │  users   │ │ data_sources │ │ heart_rate │ │       hrv        │ │   │
│  │  └──────────┘ └──────────────┘ └────────────┘ └──────────────────┘ │   │
│  │                                                                      │   │
│  │  ┌────────────────┐ ┌──────────┐ ┌────────────┐ ┌──────────────┐   │   │
│  │  │ sleep_sessions │ │  steps   │ │  workouts  │ │ raw_uploads  │   │   │
│  │  └────────────────┘ └──────────┘ └────────────┘ └──────────────┘   │   │
│  │                                                                      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                     FILE STORAGE (S3 / Local)                       │   │
│  │  - Raw uploaded files (ZIP, FIT, CSV, XML)                          │   │
│  │  - Retention: 90 days                                               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                         EXTERNAL SERVICES                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────────────────────┐  │
│  │  Fitbit API    │  │   Oura API     │  │       WHOOP API              │  │
│  │  OAuth 2.0     │  │   OAuth 2.0    │  │       OAuth 2.0              │  │
│  └────────────────┘  └────────────────┘  └──────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Component Breakdown

### 1. Frontend (Next.js Application)

**Responsibilities:**
- User interface rendering
- Client-side routing
- Form handling and validation
- OAuth redirect handling
- Data visualization (charts, graphs)
- File upload UI

**Key Pages:**
- Landing page (`/`)
- Auth pages (`/login`, `/register`)
- Device selection (`/devices`)
- Upload interface (`/upload`)
- Dashboard (`/dashboard`)
- Settings (`/settings`)

**State Management:**
- React Context for global state
- Local state for component-specific data
- NextAuth.js for authentication state

---

### 2. Backend API Server (Node.js + Express)

**Responsibilities:**
- RESTful API endpoints
- JWT authentication
- OAuth token management
- Request validation
- Rate limiting
- CORS handling

**Modules:**

#### Auth Module
- User registration and login
- Password hashing (bcrypt)
- JWT generation and validation
- Email verification (future)

#### OAuth Module
- Authorization URL generation
- Token exchange
- Token refresh logic
- Encrypted token storage

#### Upload Module
- Multipart file handling
- File validation (type, size)
- Storage management
- Job queuing for parsing

#### Data Query Module
- Heart rate, HRV, sleep, steps, workouts queries
- Aggregation and summary calculations
- Date range filtering
- Pagination

#### Export Module
- CSV generation
- ZIP packaging
- Temporary download links

---

### 3. Parser Layer

**Responsibilities:**
- Asynchronous file parsing
- Data extraction from device-specific formats
- Transformation to unified schema
- Error handling and retry logic

**Parsers:**

| Parser | Input Format | Libraries Used |
|--------|--------------|----------------|
| **Apple Health** | ZIP → export.xml | fast-xml-parser, adm-zip |
| **Garmin** | .FIT files | fitdecode, fit-parser |
| **Samsung** | ZIP → multiple CSVs | csv-parser, adm-zip |
| **Polar** | CSV, TCX | csv-parser, tcx-js |
| **Suunto** | CSV, GPX | csv-parser, gpx-parse |

**Processing Flow:**
1. File uploaded → stored in `/uploads`
2. Job queued in `raw_uploads` table
3. Worker picks up job
4. Parser extracts data
5. Data normalized and inserted into DB
6. Status updated to `completed` or `failed`

---

### 4. Database Layer (PostgreSQL)

**Responsibilities:**
- Persistent data storage
- ACID transactions
- Indexing for fast queries
- Data integrity constraints

**Schema:**
- 8 tables (users, data_sources, heart_rate, hrv, sleep_sessions, steps, workouts, raw_uploads)
- Foreign key relationships
- Indexes on user_id, timestamp columns
- UUID primary keys

---

### 5. File Storage

**Development:** Local filesystem (`/uploads`)
**Production:** AWS S3 or equivalent cloud storage

**Structure:**
```
/uploads
  /{user_id}
    /{upload_id}
      /original_file.zip
```

---

## Technology Stack

### Frontend

| Technology | Version | Purpose |
|------------|---------|---------|
| Next.js | 14.x | React framework with SSR |
| React | 18.x | UI library |
| TypeScript | 5.x | Type safety |
| Tailwind CSS | 3.x | Utility-first styling |
| NextAuth.js | 4.x | Authentication |
| Chart.js / Recharts | - | Data visualization |

### Backend

| Technology | Version | Purpose |
|------------|---------|---------|
| Node.js | 18.x | Runtime environment |
| Express | 5.x | Web framework |
| TypeScript | 5.x | Type safety |
| PostgreSQL | 14+ | Relational database |
| pg | 8.x | PostgreSQL client |
| jsonwebtoken | 9.x | JWT handling |
| bcryptjs | 3.x | Password hashing |
| multer | 2.x | File upload handling |

### Parsing Libraries

| Library | Purpose |
|---------|---------|
| fast-xml-parser | Apple Health XML parsing |
| csv-parser | CSV file parsing |
| adm-zip | ZIP file extraction |
| fit-parser | Garmin FIT file decoding |

### DevOps

| Tool | Purpose |
|------|---------|
| Git | Version control |
| Docker | Containerization (future) |
| GitHub Actions | CI/CD (future) |
| Vercel | Frontend hosting (production) |
| AWS / Digital Ocean | Backend hosting (production) |

---

## Data Flow

### OAuth Connection Flow

```
User clicks "Connect Fitbit"
   ↓
Frontend → GET /api/v1/oauth/fitbit/authorize
   ↓
Backend generates authorization URL with state
   ↓
Redirect user to Fitbit OAuth page
   ↓
User authorizes app on Fitbit
   ↓
Fitbit redirects to /oauth/fitbit/callback?code=XXX
   ↓
Backend exchanges code for access/refresh tokens
   ↓
Tokens encrypted and stored in data_sources table
   ↓
Background job: Fetch last 30 days of data
   ↓
Data normalized and inserted into heart_rate, sleep, etc.
   ↓
Frontend shows "Connected" status
```

### Manual Upload Flow

```
User selects file and device type
   ↓
Frontend → POST /upload (multipart/form-data)
   ↓
Backend validates file (size, type)
   ↓
File stored in /uploads/{user_id}/{upload_id}/
   ↓
Record created in raw_uploads table (status: pending)
   ↓
Backend returns upload_id to frontend
   ↓
Async worker picks up job
   ↓
Parser extracts data from file
   ↓
Data transformed to unified schema
   ↓
Bulk insert into heart_rate, sleep, steps, etc.
   ↓
Update raw_uploads (status: completed, records_processed: N)
   ↓
Frontend polls /upload/:uploadId/status
   ↓
Shows success with data breakdown
```

### Dashboard Query Flow

```
User opens dashboard
   ↓
Frontend → GET /api/v1/data/summary?start_date=...
   ↓
Backend queries PostgreSQL:
  - SELECT aggregates from heart_rate, sleep, steps
  - Filter by user_id and date range
   ↓
Database returns summarized data
   ↓
Backend formats response
   ↓
Frontend renders charts and cards
```

---

## Security Architecture

### 1. Authentication

- **JWT tokens** for stateless auth
- **HttpOnly cookies** (optional, for SSR)
- **Bcrypt password hashing** (cost factor: 10)
- **Token expiration:** 7 days

### 2. OAuth Token Security

- **Encryption:** AES-256 for `oauth_access_token` and `oauth_refresh_token`
- **Key management:** Environment variable `ENCRYPTION_KEY`
- **Storage:** Never log tokens in plaintext

### 3. File Upload Security

- **Type validation:** Only allow .zip, .fit, .csv, .xml, .tcx, .gpx
- **Size limits:** 100MB max per file
- **Virus scanning:** (Future) Integrate ClamAV or similar
- **Sandboxed parsing:** Run parsers in isolated workers

### 4. API Security

- **CORS:** Whitelist frontend origin
- **Rate limiting:** Per-endpoint limits (see API spec)
- **Input validation:** Joi or Zod for request schemas
- **SQL injection prevention:** Parameterized queries only
- **XSS prevention:** Sanitize user inputs

### 5. Data Privacy

- **User isolation:** All queries filter by `user_id`
- **HTTPS only:** TLS 1.3 in production
- **GDPR compliance:** Data deletion endpoint (future)

---

## Deployment Architecture

### Development

```
┌─────────────┐       ┌─────────────┐       ┌──────────────┐
│  Frontend   │       │   Backend   │       │  PostgreSQL  │
│  localhost  │  ───▶ │  localhost  │  ───▶ │   localhost  │
│   :3000     │       │    :3001    │       │    :5432     │
└─────────────┘       └─────────────┘       └──────────────┘
```

### Production (Recommended)

```
┌─────────────────────────────────────────────────────────────┐
│                         USERS                               │
└─────────────────────────┬───────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                    CDN (Vercel Edge)                        │
│             Frontend static files + edge functions          │
└─────────────────────────┬───────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│              Load Balancer (ALB / Nginx)                    │
└─────────────────────────┬───────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│            Backend API Servers (2+ instances)               │
│                   Node.js + Express                         │
└─────────────────────────┬───────────────────────────────────┘
                          │
            ┌─────────────┼─────────────┐
            ▼             ▼             ▼
┌────────────────┐  ┌────────────┐  ┌──────────────┐
│   PostgreSQL   │  │     S3     │  │    Redis     │
│   (RDS/DO)     │  │  (files)   │  │  (cache)     │
└────────────────┘  └────────────┘  └──────────────┘
```

**Components:**
- **Frontend:** Deployed on Vercel (or Netlify)
- **Backend:** Dockerized, deployed on AWS ECS / Digital Ocean App Platform
- **Database:** Managed PostgreSQL (AWS RDS / Digital Ocean Managed DB)
- **File Storage:** AWS S3 with presigned URLs
- **Cache:** Redis for session storage and rate limiting (future)

---

## Scalability Considerations

### Current MVP Constraints

- **Single backend instance**
- **No caching layer**
- **Synchronous parsing** (blocks API thread)

### Future Scaling Strategies

#### 1. Horizontal Scaling

- **Multiple backend instances** behind load balancer
- **Stateless API design** (JWT, no server-side sessions)
- **Shared database** (PostgreSQL with read replicas)

#### 2. Asynchronous Processing

- **Message queue** (RabbitMQ / AWS SQS) for file parsing
- **Worker processes** separate from API servers
- **Job status tracking** in database

#### 3. Database Optimization

- **Table partitioning** for time-series data (heart_rate, etc.)
- **Read replicas** for dashboard queries
- **Connection pooling** (pg-pool)

#### 4. Caching

- **Redis** for:
  - User sessions
  - API response caching
  - Rate limit counters
- **CDN caching** for static assets

#### 5. Monitoring

- **Application metrics** (Prometheus + Grafana)
- **Error tracking** (Sentry)
- **Performance monitoring** (New Relic / DataDog)
- **Database monitoring** (pg_stat_statements)

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2025-12-10 | Initial architecture design |
