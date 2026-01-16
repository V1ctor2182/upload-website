# Wearable Data Collection Platform

A web-based platform that enables researchers and health enthusiasts to collect, aggregate, and visualize wearable health data from multiple device ecosystems.

## Project Overview

This platform allows users to:
- Connect wearable devices via OAuth (Fitbit, Oura, WHOOP)
- Upload health data exports manually (Apple Health, Garmin, Samsung, Polar)
- View unified health data dashboard
- Export aggregated data for research

## Project Structure1

```
├── frontend/          # Next.js web application
├── backend/           # API server (Node.js/Express)
├── docs/             # Technical documentation
│   ├── architecture/ # System design documents
│   └── api-specs/   # API endpoint specifications
├── META/            # Product requirements and planning
└── .github/         # CI/CD workflows
```

## Development Status

**Current Milestone:** M1 - Requirements & Architecture (In Progress)

See [META/milestone.md](META/milestone.md) for detailed roadmap.

## Tech Stack

- **Frontend:** Next.js 14, React, TypeScript, Tailwind CSS
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL
- **File Storage:** Local (development), S3 (production)
- **Auth:** NextAuth.js

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Installation

```bash
# Install frontend dependencies
cd frontend
npm install

# Install backend dependencies
cd ../backend
npm install
```

### Environment Setup

See `.env.example` files in frontend and backend directories.

## Documentation

- [Product Requirements Document](META/prd.md)
- [Milestone Breakdown](META/milestone.md)
- [Feature Specifications](META/feature.md)

## License

MIT
