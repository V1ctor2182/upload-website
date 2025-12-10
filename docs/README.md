# Documentation
## Wearable Data Collection Platform

Welcome to the technical documentation for the Wearable Data Collection Platform MVP.

---

## 📁 Documentation Structure

```
docs/
├── architecture/           # System design and data models
│   ├── system-architecture.md
│   ├── database-schema.md
│   ├── health-metrics.md
│   └── device-support-matrix.md
├── api-specs/             # API endpoint specifications
│   └── api-specification.md
├── setup/                 # Installation and setup guides
│   └── database-setup.md
└── README.md              # This file
```

---

## 🏗️ Architecture Documentation

### [System Architecture](architecture/system-architecture.md)
Complete system architecture including:
- High-level architecture diagram
- Component breakdown (Frontend, Backend, Parser Layer, Database)
- Technology stack decisions
- Data flow diagrams
- Security architecture
- Deployment architecture
- Scalability considerations

### [Database Schema](architecture/database-schema.md)
Database design specification:
- Entity relationship diagram
- Table definitions (8 tables)
- Indexes and performance optimization
- Sample queries
- Data retention policies
- Migration scripts

### [Health Metrics](architecture/health-metrics.md)
Health data definitions:
- Core metrics (HR, HRV, Sleep, Steps, Workouts, Calories, GPS)
- Units and granularity
- Normal ranges
- Device support matrix per metric
- Data format examples

### [Device Support Matrix](architecture/device-support-matrix.md)
Comprehensive device integration guide:
- OAuth devices (Fitbit, Oura, WHOOP)
  - API documentation
  - Authentication flows
  - Rate limits
  - Data retrieval endpoints
- Manual upload devices (Apple, Garmin, Samsung, Polar, Suunto)
  - Export instructions
  - File format specifications
  - Parsing strategies

---

## 🔌 API Documentation

### [API Specification](api-specs/api-specification.md)
RESTful API reference:
- Authentication endpoints
- OAuth connection flows
- File upload endpoints
- Health data query endpoints
- Data export endpoints
- Error handling
- Rate limiting
- Pagination

---

## 🚀 Setup Guides

### [Database Setup](setup/database-setup.md)
PostgreSQL installation and configuration:
- Installation (macOS, Linux, Windows, Docker)
- Database creation
- Running migrations
- Connection testing
- Troubleshooting
- Backup/restore procedures

---

## 📋 Quick Links

| Resource | Description |
|----------|-------------|
| [PRD](../META/prd.md) | Product Requirements Document |
| [Milestones](../META/milestone.md) | Development roadmap |
| [Features](../META/feature.md) | Feature specifications |
| [Project README](../README.md) | Main project overview |

---

## 🎯 Current Milestone: M1 Complete ✅

**Milestone 1: Requirements & Architecture**

- ✅ Data requirements defined
- ✅ Device support matrix documented
- ✅ System architecture designed
- ✅ Database schema created
- ✅ API specification documented
- ✅ Development environment scaffolded

**Next Up: Milestone 2 - Website User Flow**

---

## 📝 Document Conventions

### Version Control
All documents include:
- Version number
- Last updated date
- Document history table

### Code Examples
- Syntax highlighting by language
- Comments for clarity
- Runnable where applicable

### Diagrams
- ASCII art for compatibility
- Clear labeling
- Visual hierarchy

---

## 🤝 Contributing

When updating documentation:

1. **Maintain consistency** with existing formatting
2. **Update version numbers** and dates
3. **Add to document history** table
4. **Cross-reference** related documents
5. **Test code examples** before committing

---

## 📞 Support

For questions about:
- **Architecture:** See [system-architecture.md](architecture/system-architecture.md)
- **Database:** See [database-schema.md](architecture/database-schema.md)
- **API:** See [api-specification.md](api-specs/api-specification.md)
- **Setup:** See [database-setup.md](setup/database-setup.md)

---

**Last Updated:** December 10, 2025
**Milestone:** M1 - Requirements & Architecture
**Status:** Complete
