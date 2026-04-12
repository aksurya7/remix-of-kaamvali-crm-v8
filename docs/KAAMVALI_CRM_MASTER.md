# Kaamvali CRM - Master System Document

## 1. System Overview
Kaamvali CRM is a complete maid-client management system including:
- Client acquisition
- Maid registration
- Matching engine
- Contract management
- After-sales tracking
- Dashboard analytics

---

## 2. Core Modules

### 2.1 Client Module
- Step-based form
- Multi-requirements
- Preferences
- Commercial details
- Contract tracking

### 2.2 Maid Module
- Registration
- Skills
- Availability
- Performance tracking

### 2.3 Matching Engine
- Hybrid system:
  - Hard filters: location, working hours
  - Soft scoring: skills, salary, experience
- Admin control for exclusion rules

### 2.4 After Sales System
- Contracts per requirement
- Replacement tracking
- Renewal system
- Full history timeline

### 2.5 Dashboard
- Overview
- Client analytics
- Maid analytics
- Contract & revenue

---

## 3. Global Modules (IMPORTANT)

All modules must be reusable across system:

- Services
- Skills
- Religion → Community
- Work type
- Salary
- Gender
- Age

All data comes from backend tables.

---

## 4. Key Business Rules

### Client
- One client → multiple requirements
- Each requirement independent

### Maid
- One primary service
- Other services secondary

### Matching
- No caching
- Always live DB
- Admin control over exclusions

---

## 5. Admin Controls

Admin can:
- Manage services & skills
- Control matching rules
- Configure forms
- Manage blacklist

---

## 6. Blacklist System

- Maid blacklist
- Client blacklist
- Reason required

---

## 7. UI Principles

- Clean (Google style)
- No clutter
- Tabs-based navigation
- Show only relevant data

---

## 8. Development Rules

- Do NOT hardcode values
- Always use backend data
- Reusable components only
- No duplicate logic