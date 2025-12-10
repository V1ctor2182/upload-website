# API Specification
## Wearable Data Collection Platform

**Version:** 1.0.0
**Base URL:** `http://localhost:3001/api/v1` (development)
**Last Updated:** December 10, 2025

---

## Overview

RESTful API for wearable data collection, OAuth integration, and health data management.

### API Principles

- **REST-compliant** endpoints
- **JSON** request/response format
- **JWT** authentication
- **Rate limiting** applied
- **CORS** enabled for web frontend

---

## Authentication

All protected endpoints require a JWT token in the Authorization header:

```http
Authorization: Bearer <jwt_token>
```

### Get JWT Token

Obtained via `/auth/login` or `/auth/register` endpoints.

---

## Endpoints

### 1. Authentication & User Management

#### 1.1 Register User

```http
POST /api/v1/auth/register
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "name": "John Doe"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "name": "John Doe",
      "email_verified": false,
      "created_at": "2025-12-10T10:00:00Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

#### 1.2 Login

```http
POST /api/v1/auth/login
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "name": "John Doe"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

#### 1.3 Get Current User

```http
GET /api/v1/auth/me
```

**Headers:** `Authorization: Bearer <token>`

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "email_verified": true,
    "created_at": "2025-12-10T10:00:00Z"
  }
}
```

---

### 2. OAuth Connections

#### 2.1 Initiate Fitbit OAuth

```http
GET /api/v1/oauth/fitbit/authorize
```

**Headers:** `Authorization: Bearer <token>`

**Response (302 Redirect):**
Redirects to Fitbit authorization URL.

**Query Parameters Added:**
- `client_id`: Fitbit app client ID
- `redirect_uri`: Callback URL
- `scope`: activity heartrate sleep profile

---

#### 2.2 Fitbit OAuth Callback

```http
GET /api/v1/oauth/fitbit/callback?code=AUTH_CODE&state=STATE
```

**Automatic Processing:**
1. Exchanges `code` for access/refresh tokens
2. Stores encrypted tokens in database
3. Creates `data_sources` entry
4. Initiates historical data pull (last 30 days)

**Response (302 Redirect):**
Redirects to frontend confirmation page.

---

#### 2.3 Initiate Oura OAuth

```http
GET /api/v1/oauth/oura/authorize
```

**Headers:** `Authorization: Bearer <token>`

**Response (302 Redirect):**
Redirects to Oura authorization URL.

---

#### 2.4 Oura OAuth Callback

```http
GET /api/v1/oauth/oura/callback?code=AUTH_CODE&state=STATE
```

Same flow as Fitbit callback.

---

#### 2.5 Initiate WHOOP OAuth

```http
GET /api/v1/oauth/whoop/authorize
```

**Headers:** `Authorization: Bearer <token>`

**Response (302 Redirect):**
Redirects to WHOOP authorization URL.

---

#### 2.6 WHOOP OAuth Callback

```http
GET /api/v1/oauth/whoop/callback?code=AUTH_CODE&state=STATE
```

Same flow as Fitbit callback.

---

#### 2.7 Disconnect Device

```http
DELETE /api/v1/oauth/:provider/disconnect
```

**Path Parameters:**
- `provider`: fitbit, oura, or whoop

**Headers:** `Authorization: Bearer <token>`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Fitbit disconnected successfully"
}
```

---

### 3. File Upload

#### 3.1 Upload Health Data File

```http
POST /api/v1/upload
```

**Headers:**
- `Authorization: Bearer <token>`
- `Content-Type: multipart/form-data`

**Form Data:**
- `file`: File (ZIP, FIT, CSV, XML, TCX, GPX)
- `device_type`: apple, garmin, samsung, polar, suunto

**Response (202 Accepted):**
```json
{
  "success": true,
  "data": {
    "upload_id": "uuid",
    "filename": "export.zip",
    "file_size": 10485760,
    "status": "processing",
    "message": "File uploaded successfully. Processing in background."
  }
}
```

---

#### 3.2 Get Upload Status

```http
GET /api/v1/upload/:uploadId/status
```

**Path Parameters:**
- `uploadId`: UUID from upload response

**Headers:** `Authorization: Bearer <token>`

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "filename": "export.zip",
    "status": "completed",
    "records_processed": 15420,
    "processing_started_at": "2025-12-10T10:05:00Z",
    "processing_completed_at": "2025-12-10T10:06:30Z",
    "breakdown": {
      "heart_rate": 8640,
      "sleep_sessions": 30,
      "steps": 720,
      "workouts": 15
    }
  }
}
```

**Possible Status Values:**
- `pending`: Awaiting processing
- `processing`: Currently parsing
- `completed`: Successfully processed
- `failed`: Processing failed (see `error_message`)

---

### 4. Data Sources Management

#### 4.1 List Connected Devices

```http
GET /api/v1/devices
```

**Headers:** `Authorization: Bearer <token>`

**Response (200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "type": "fitbit",
      "connection_method": "oauth",
      "connection_status": "connected",
      "last_sync_at": "2025-12-10T09:00:00Z",
      "created_at": "2025-12-01T10:00:00Z"
    },
    {
      "id": "uuid",
      "type": "apple",
      "connection_method": "upload",
      "connection_status": "connected",
      "last_sync_at": "2025-12-09T15:30:00Z",
      "created_at": "2025-12-05T12:00:00Z"
    }
  ]
}
```

---

### 5. Health Data Queries

#### 5.1 Get Heart Rate Data

```http
GET /api/v1/data/heart-rate
```

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `start_date`: ISO 8601 date (default: 7 days ago)
- `end_date`: ISO 8601 date (default: now)
- `source_id`: Filter by device (optional)
- `resting_only`: true/false (optional)

**Example:**
```http
GET /api/v1/data/heart-rate?start_date=2025-12-01&end_date=2025-12-10&resting_only=true
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "count": 8640,
    "records": [
      {
        "timestamp": "2025-12-10T10:00:00Z",
        "value": 72,
        "resting_hr": true,
        "source": {
          "type": "fitbit",
          "id": "uuid"
        }
      }
    ],
    "summary": {
      "avg": 68,
      "min": 52,
      "max": 145,
      "resting_avg": 58
    }
  }
}
```

---

#### 5.2 Get HRV Data

```http
GET /api/v1/data/hrv
```

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `start_date`: ISO 8601 date
- `end_date`: ISO 8601 date
- `source_id`: Filter by device (optional)

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "count": 30,
    "records": [
      {
        "timestamp": "2025-12-10T06:00:00Z",
        "rmssd": 45.2,
        "sdnn": 62.8,
        "source": {
          "type": "oura",
          "id": "uuid"
        }
      }
    ],
    "summary": {
      "avg_rmssd": 42.5,
      "avg_sdnn": 58.3
    }
  }
}
```

---

#### 5.3 Get Sleep Data

```http
GET /api/v1/data/sleep
```

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `start_date`: ISO 8601 date
- `end_date`: ISO 8601 date
- `source_id`: Filter by device (optional)

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "count": 7,
    "records": [
      {
        "start_time": "2025-12-09T23:00:00Z",
        "end_time": "2025-12-10T07:30:00Z",
        "duration_minutes": 510,
        "deep_minutes": 120,
        "light_minutes": 260,
        "rem_minutes": 90,
        "awake_minutes": 40,
        "efficiency_percent": 92.2,
        "sleep_score": 85,
        "source": {
          "type": "oura",
          "id": "uuid"
        }
      }
    ],
    "summary": {
      "avg_duration": 450,
      "avg_efficiency": 88.5,
      "total_nights": 7
    }
  }
}
```

---

#### 5.4 Get Steps Data

```http
GET /api/v1/data/steps
```

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `start_date`: ISO 8601 date
- `end_date`: ISO 8601 date
- `granularity`: daily or hourly (default: daily)
- `source_id`: Filter by device (optional)

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "count": 7,
    "records": [
      {
        "date": "2025-12-10",
        "count": 8542,
        "source": {
          "type": "fitbit",
          "id": "uuid"
        }
      }
    ],
    "summary": {
      "total_steps": 52340,
      "avg_daily": 7477,
      "days": 7
    }
  }
}
```

---

#### 5.5 Get Workouts Data

```http
GET /api/v1/data/workouts
```

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `start_date`: ISO 8601 date
- `end_date`: ISO 8601 date
- `type`: Filter by activity type (optional)
- `source_id`: Filter by device (optional)

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "count": 5,
    "records": [
      {
        "id": "uuid",
        "start_time": "2025-12-10T06:00:00Z",
        "end_time": "2025-12-10T07:00:00Z",
        "duration_minutes": 60,
        "type": "running",
        "calories_burned": 450,
        "distance_meters": 8000,
        "avg_heart_rate": 145,
        "max_heart_rate": 172,
        "elevation_gain": 120,
        "source": {
          "type": "garmin",
          "id": "uuid"
        }
      }
    ],
    "summary": {
      "total_workouts": 5,
      "total_duration": 300,
      "total_calories": 2100,
      "types": ["running", "cycling", "strength"]
    }
  }
}
```

---

#### 5.6 Get Data Summary

```http
GET /api/v1/data/summary
```

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `start_date`: ISO 8601 date (default: 30 days ago)
- `end_date`: ISO 8601 date (default: now)

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "period": {
      "start": "2025-11-10T00:00:00Z",
      "end": "2025-12-10T23:59:59Z",
      "days": 30
    },
    "devices": [
      {
        "type": "fitbit",
        "status": "connected",
        "last_sync": "2025-12-10T09:00:00Z"
      },
      {
        "type": "apple",
        "status": "connected",
        "last_sync": "2025-12-09T15:30:00Z"
      }
    ],
    "data_points": {
      "heart_rate": 259200,
      "hrv": 30,
      "sleep_sessions": 30,
      "steps": 720,
      "workouts": 15
    },
    "health_metrics": {
      "avg_resting_hr": 58,
      "avg_hrv_rmssd": 42.5,
      "avg_sleep_duration": 450,
      "avg_daily_steps": 7477,
      "total_workouts": 15
    }
  }
}
```

---

### 6. Data Export

#### 6.1 Export Data as CSV

```http
POST /api/v1/export/csv
```

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "data_types": ["heart_rate", "sleep", "steps"],
  "start_date": "2025-11-01",
  "end_date": "2025-12-10",
  "source_ids": ["uuid1", "uuid2"]
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "download_url": "/api/v1/export/download/uuid.zip",
    "expires_at": "2025-12-10T12:00:00Z",
    "files": [
      "heart_rate.csv",
      "sleep.csv",
      "steps.csv"
    ]
  }
}
```

---

## Error Responses

### Standard Error Format

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {}
  }
}
```

### Common Error Codes

| HTTP Status | Error Code | Description |
|-------------|------------|-------------|
| 400 | `INVALID_REQUEST` | Malformed request body |
| 401 | `UNAUTHORIZED` | Missing or invalid JWT token |
| 403 | `FORBIDDEN` | Insufficient permissions |
| 404 | `NOT_FOUND` | Resource not found |
| 409 | `CONFLICT` | Resource already exists |
| 413 | `FILE_TOO_LARGE` | Upload exceeds size limit |
| 422 | `VALIDATION_ERROR` | Invalid data format |
| 429 | `RATE_LIMIT_EXCEEDED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Server error |
| 503 | `SERVICE_UNAVAILABLE` | Temporary unavailability |

---

## Rate Limiting

| Endpoint Category | Rate Limit |
|-------------------|------------|
| **Auth** (`/auth/*`) | 10 requests/minute |
| **OAuth** (`/oauth/*`) | 5 requests/minute |
| **Upload** (`/upload`) | 10 uploads/hour |
| **Data Queries** (`/data/*`) | 100 requests/minute |
| **Export** (`/export/*`) | 5 requests/hour |

**Rate Limit Headers:**
```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1670673600
```

---

## Pagination

For endpoints returning large datasets:

**Query Parameters:**
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 100, max: 1000)

**Response Format:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 100,
    "total_pages": 5,
    "total_items": 450
  }
}
```

---

## Webhooks (Future)

Placeholder for future webhook support for real-time data sync notifications.

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2025-12-10 | Initial API specification |
