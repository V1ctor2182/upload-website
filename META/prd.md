# Product Requirements Document (PRD)
## Wearable Data Collection Platform - MVP

**Version:** 1.0
**Last Updated:** December 10, 2025
**Status:** MVP Definition

---

## 1. Executive Summary

### 1.1 Product Vision
A web-based platform that enables researchers and health enthusiasts to collect, aggregate, and visualize wearable health data from multiple device ecosystems without requiring native mobile applications or complex integrations like Terra.

### 1.2 MVP Goal
**Collect wearable data from as many users as possible using only the website.**

### 1.3 Key Value Proposition
- **Broad device coverage** without native app development
- **Unified data model** across all wearable ecosystems
- **Simple user experience** for both OAuth and manual upload flows
- **Research-ready** data export and visualization

---

## 2. Problem Statement

### 2.1 Current Challenges
1. **Fragmented Ecosystem:** Health data is siloed across Fitbit, Apple Watch, Garmin, Oura, WHOOP, Samsung, and others
2. **Complex Integration:** Terra and similar services add cost and complexity
3. **Native App Requirement:** Apple HealthKit requires iOS app development
4. **User Friction:** Users struggle to export and share their health data

### 2.2 Target Users

| User Type | Description | Primary Need |
|-----------|-------------|--------------|
| **Researchers** | Academic/clinical study coordinators | Collect participant wearable data efficiently |
| **Health Enthusiasts** | Quantified-self individuals | Aggregate personal data across devices |
| **Wellness Programs** | Corporate/insurance wellness initiatives | Track employee/member health metrics |
| **Pilot Study Participants** | Early adopters willing to share data | Simple upload/connection experience |

---

## 3. Product Scope

### 3.1 In Scope (MVP)
- OAuth integration for cloud-connected devices (Fitbit, Oura, WHOOP)
- Manual file upload for export-capable devices (Apple Health, Garmin, Samsung, Polar)
- Unified data parsing and storage
- Basic data summary dashboard
- User authentication and data privacy

### 3.2 Out of Scope (MVP)
- Native iOS/Android applications
- Terra integration
- Real-time continuous sync
- Machine learning analytics
- Advanced visualizations
- Multi-tenancy for research organizations

### 3.3 Future Considerations (Post-MVP)
- Automated re-sync scheduling
- Lightweight iOS middleware app for HealthKit
- Email reminders for data upload
- Advanced analytics and ML predictions
- White-label solutions for researchers

---

## 4. Device Support Matrix

### 4.1 OAuth-Connected Devices (Automatic Sync)

| Device | Connection Method | Data Available | API Documentation |
|--------|------------------|----------------|-------------------|
| **Fitbit** | OAuth 2.0 | HR, HRV, Sleep, Steps, Calories, Activities, GPS | [Fitbit Web API](https://dev.fitbit.com/build/reference/web-api/) |
| **Oura Ring** | OAuth 2.0 | Sleep, Readiness, HR, HRV, Activity | [Oura API](https://cloud.ouraring.com/docs/) |
| **WHOOP** | OAuth 2.0 | Recovery, Strain, Sleep, HR, HRV | [WHOOP API](https://developer.whoop.com/) |

### 4.2 Manual Upload Devices

| Device | Export Format | Data Available | Export Path |
|--------|--------------|----------------|-------------|
| **Apple Watch/iPhone** | ZIP (export.xml) | HR, HRV, Sleep, Steps, Workouts, ECG | Health App → Profile → Export All Health Data |
| **Garmin** | .FIT files | GPS, HR, Activities, Workouts | Garmin Connect → Export Activity |
| **Samsung Health** | ZIP (CSV files) | HR, Sleep, Steps, Stress | Samsung Health → Settings → Download Personal Data |
| **Polar** | CSV/TCX | HR, Activities, Sleep | Polar Flow → Export |
| **Suunto** | CSV/GPX | HR, GPS, Activities | Suunto App → Export |

---

## 5. Data Requirements

### 5.1 Core Health Metrics

| Metric | Description | Unit | Priority |
|--------|-------------|------|----------|
| **Heart Rate** | Instantaneous and resting HR | BPM | P0 |
| **Heart Rate Variability (HRV)** | RMSSD, SDNN variants | ms | P0 |
| **Sleep** | Duration, stages, efficiency | hours/% | P0 |
| **Steps** | Daily step count | count | P0 |
| **Workouts/Activities** | Type, duration, intensity | various | P1 |
| **Calories** | Active and total burned | kcal | P1 |
| **GPS/Routes** | Workout location data | lat/lng | P2 |
| **Stress/Recovery** | Device-specific scores | score | P2 |

### 5.2 Data Retention
- **Raw uploads:** Stored indefinitely for audit/debug
- **Processed data:** Retained per user consent
- **OAuth tokens:** Encrypted, refreshed automatically
- **Historical pull:** Last 30 days on initial OAuth connection

---

## 6. User Experience Requirements

### 6.1 User Journey

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           USER JOURNEY FLOW                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────┐    ┌─────────────┐  │
│  │  Landing │ →  │  Sign Up /   │ →  │    Device     │ →  │   Connect   │  │
│  │   Page   │    │    Login     │    │   Selection   │    │  or Upload  │  │
│  └──────────┘    └──────────────┘    └───────────────┘    └─────────────┘  │
│                                                                      │      │
│                                                                      ▼      │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────┐    ┌─────────────┐  │
│  │ Dashboard│ ←  │    Data      │ ←  │   Processing  │ ←  │ Confirmation│  │
│  │   View   │    │   Summary    │    │    Status     │    │    Page     │  │
│  └──────────┘    └──────────────┘    └───────────────┘    └─────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Page Requirements

#### 6.2.1 Landing Page
- Clear value proposition
- Device compatibility showcase
- CTA to sign up/login
- Trust indicators (data privacy, security)

#### 6.2.2 Device Selection Page
- Visual device grid with icons
- Clear distinction between OAuth vs Upload methods
- Device-specific instructions
- Multi-device selection support

#### 6.2.3 OAuth Connection Flow
- One-click connect buttons
- Redirect handling
- Success/failure feedback
- Permission scope explanation

#### 6.2.4 File Upload Flow
- Drag-and-drop interface
- Step-by-step export instructions per device
- Progress indicator during upload
- File validation feedback
- Supported format indicators (.zip, .fit, .csv)

#### 6.2.5 Confirmation Page
- Upload/connection success status
- Data categories detected
- Record count summary
- Next steps guidance

#### 6.2.6 Dashboard
- Last sync timestamp per device
- Data category breakdown
- Heart rate chart (daily/weekly)
- Sleep summary visualization
- Steps summary
- Export options

---

## 7. Technical Requirements

### 7.1 Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          SYSTEM ARCHITECTURE                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    ┌──────────────────────────────────────────────────────────────────┐    │
│    │                         FRONTEND (Web)                           │    │
│    │  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌────────┐ │    │
│    │  │ Landing │  │ Device  │  │  OAuth  │  │ Upload  │  │Dashboard│ │    │
│    │  │  Page   │  │ Select  │  │  Flow   │  │  Flow   │  │  View   │ │    │
│    │  └─────────┘  └─────────┘  └─────────┘  └─────────┘  └────────┘ │    │
│    └──────────────────────────────────────────────────────────────────┘    │
│                                      │                                      │
│                                      ▼                                      │
│    ┌──────────────────────────────────────────────────────────────────┐    │
│    │                         BACKEND (API)                            │    │
│    │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐ │    │
│    │  │   Auth   │  │  OAuth   │  │  Upload  │  │   Data Query     │ │    │
│    │  │ Service  │  │ Handler  │  │ Handler  │  │    Service       │ │    │
│    │  └──────────┘  └──────────┘  └──────────┘  └──────────────────┘ │    │
│    └──────────────────────────────────────────────────────────────────┘    │
│                                      │                                      │
│                                      ▼                                      │
│    ┌──────────────────────────────────────────────────────────────────┐    │
│    │                       PARSER LAYER                               │    │
│    │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐ │    │
│    │  │  Apple   │  │  Garmin  │  │ Samsung  │  │   Polar/Suunto   │ │    │
│    │  │  Parser  │  │  Parser  │  │  Parser  │  │     Parser       │ │    │
│    │  └──────────┘  └──────────┘  └──────────┘  └──────────────────┘ │    │
│    └──────────────────────────────────────────────────────────────────┘    │
│                                      │                                      │
│                                      ▼                                      │
│    ┌──────────────────────────────────────────────────────────────────┐    │
│    │                         DATABASE                                 │    │
│    │  ┌──────┐ ┌────────────┐ ┌──────────┐ ┌───────┐ ┌─────────────┐ │    │
│    │  │Users │ │DataSources │ │HeartRate │ │ Sleep │ │  Workouts   │ │    │
│    │  └──────┘ └────────────┘ └──────────┘ └───────┘ └─────────────┘ │    │
│    └──────────────────────────────────────────────────────────────────┘    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Technology Stack (Recommended)

| Layer | Technology | Rationale |
|-------|------------|-----------|
| **Frontend** | Next.js / React | SSR, excellent DX, ecosystem |
| **Styling** | Tailwind CSS | Rapid UI development |
| **Backend** | Node.js / Python FastAPI | Flexibility, parser ecosystem |
| **Database** | PostgreSQL | Relational, time-series friendly |
| **File Storage** | S3 / Cloud Storage | Raw upload storage |
| **Auth** | NextAuth.js / Auth0 | OAuth handling built-in |
| **Hosting** | Vercel / AWS | Scalability, edge functions |

### 7.3 Parser Libraries

| Device Format | Parser Library | Language |
|---------------|----------------|----------|
| Apple Health XML | xml2js, fast-xml-parser | JavaScript |
| Garmin FIT | fitdecode, garmin-fit-sdk | Python/JS |
| Samsung CSV | csv-parser | JavaScript |
| Polar CSV/TCX | csv-parser, tcx-js | JavaScript |

---

## 8. Security & Privacy Requirements

### 8.1 Data Protection
- All data encrypted at rest (AES-256)
- TLS 1.3 for data in transit
- OAuth tokens encrypted and securely stored
- No plaintext PII in logs

### 8.2 User Consent
- Explicit consent for data collection
- Clear privacy policy
- Data deletion capability (GDPR compliance)
- Granular data sharing controls

### 8.3 Authentication
- Email/password with strong password requirements
- OAuth social login (Google, Apple)
- Session management with secure cookies
- Rate limiting on auth endpoints

---

## 9. Success Metrics

### 9.1 MVP Success Criteria

| Metric | Target | Measurement |
|--------|--------|-------------|
| **User Signups** | 100+ users | Analytics |
| **Device Connections** | 50+ OAuth connections | Database |
| **File Uploads** | 100+ successful uploads | Database |
| **Data Points** | 1M+ health data points | Database |
| **User Retention** | 30% return within 7 days | Analytics |

### 9.2 Quality Metrics

| Metric | Target |
|--------|--------|
| Parse success rate | >95% |
| OAuth connection success | >90% |
| Page load time | <2s |
| Upload processing time | <30s for typical files |
| System uptime | >99% |

---

## 10. Risks & Mitigations

### 10.1 Critical Technical Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| **Large file parsing (Apple Health XML 100MB-3GB)** | **High** | **High** | Streaming XML parser (SAX, not DOM), chunked processing, background jobs, progress tracking |
| **Timezone inconsistencies across devices** | **High** | **High** | Normalize all timestamps to UTC internally, preserve original TZ in metadata, device-specific parsing rules |
| **Data deduplication (multiple sources, overlapping data)** | **High** | **High** | Composite unique keys `(user_id, source_id, timestamp, metric_type)`, source priority rules, conflict resolution UI |
| **High-volume time-series data (300K-1M HR/month)** | **High** | **High** | PostgreSQL partitioning by month, TimescaleDB for scale, dashboard aggregation queries, optional downsampling |

### 10.2 Parsing & Format Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Apple Health XML format changes | Medium | Low | Version detection, flexible parser, fallback strategies |
| Garmin FIT binary format variations | Medium | Medium | Use official SDK (garmin-fit-sdk), handle multiple FIT versions |
| Samsung export format inconsistencies | Medium | Medium | Parse both JSON and CSV variants, locale-aware CSV parsing |
| Corrupted or incomplete upload files | Medium | High | File validation, checksum verification, partial import support |
| Memory overflow on large file parsing | High | Medium | Stream-based parsers, memory limits, chunked processing |

### 10.3 Integration & API Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| API rate limits (Fitbit/Oura/WHOOP) | High | Medium | Implement queuing, respect limits, exponential backoff, user notification |
| OAuth token expiration | Medium | High | Auto-refresh logic, token refresh 5min before expiry, graceful re-auth |
| API breaking changes | Medium | Low | API version pinning, changelog monitoring, defensive parsing |
| OAuth approval delays (developer accounts) | High | Medium | Start registration in M1, prepare backup test accounts |

### 10.4 User Experience Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| User drops off during export flow | High | High | Clear instructions, video guides, device-specific walkthroughs, export templates |
| Large file upload timeouts | Medium | Medium | Chunked uploads, resumable uploads, progress feedback, compress before upload |
| Upload processing takes too long | High | Medium | Background job processing, email notification when complete, progress page |
| Confusion from duplicate/conflicting data | Medium | Medium | UI warnings, source priority settings, data reconciliation dashboard |

### 10.5 Performance & Scale Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Database query performance degradation | High | Medium | Proper indexing, table partitioning, query optimization, caching layer |
| Dashboard slow to load with large datasets | Medium | High | Pre-aggregated daily/hourly summaries, pagination, lazy loading |
| Concurrent upload processing bottleneck | Medium | Low | Queue-based job processing (Bull/BeeQueue), horizontal worker scaling |
| S3 storage costs for raw uploads | Medium | Medium | Lifecycle policies (archive after 90 days), compression, user limits |

### 10.6 Security & Privacy Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| OAuth token leakage | High | Low | Encrypt tokens at rest (AES-256), secure key management (AWS KMS), no tokens in logs |
| Uploaded files contain PII beyond health data | Medium | Medium | Privacy policy disclosure, file scanning for sensitive data, user data controls |
| GDPR compliance gaps | High | Low | Data deletion capability, export functionality, consent management, legal review |

### 10.7 Risk Priority Matrix

```
Impact vs Likelihood Matrix:

High Impact, High Likelihood (CRITICAL - Address in MVP):
- Large file parsing (Apple Health XML)
- Timezone inconsistencies
- Data deduplication
- High-volume time-series data
- User drop-off during export
- Dashboard load performance

High Impact, Medium Likelihood (Important):
- API rate limits
- Memory overflow
- OAuth approval delays
- Database query performance

Medium Impact, High Likelihood (Monitor):
- Corrupted upload files
- Upload processing delays
```

---

## 11. Dependencies

### 11.1 External Dependencies
- Fitbit Developer API access
- Oura Developer API access
- WHOOP Developer API access
- Cloud hosting provider
- Domain and SSL certificate

### 11.2 Internal Dependencies
- Design assets and branding
- Legal review of privacy policy
- User testing participants

---

## 12. Open Questions

1. **Data retention policy:** How long should we store raw uploads?
2. **Research features:** Do we need study/cohort management in MVP?
3. **Export formats:** What formats should dashboard export support?
4. **Rate limiting:** What are the actual API limits for each provider?
5. **Mobile responsiveness:** Is mobile web experience critical for MVP?

---

## Appendix A: Competitive Landscape

| Competitor | Approach | Limitation |
|------------|----------|------------|
| **Terra** | Universal API | Cost, complexity |
| **Apple Health** | Native only | Requires iOS app |
| **Google Fit** | Android focus | Limited device support |
| **Validic** | Enterprise | High cost |
| **Human API** | API aggregation | Enterprise pricing |

---

## Appendix B: Glossary

| Term | Definition |
|------|------------|
| **HRV** | Heart Rate Variability - variation in time between heartbeats |
| **RMSSD** | Root Mean Square of Successive Differences (HRV metric) |
| **OAuth** | Open Authorization - secure delegated access protocol |
| **FIT** | Flexible and Interoperable Data Transfer protocol (Garmin) |
| **HealthKit** | Apple's health data framework |

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-12-10 | - | Initial MVP PRD |
