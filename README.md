# SISAAS - Agency Management SaaS Backend

This repository contains the complete Node.js/Express backend setup with PostgreSQL integration and Gemini AI script generation for our Agency Management SaaS.

## Features

- **Users Management**: Add/remove team members with custom roles (`Admin`, `Editor`, `Developer`, `SEO`).
- **Content Calendar (60-day Roadmap)**: Schedule marketing roadmap entries containing script, directives, and captions.
- **Operations & Tasks**: Track task statuses with dynamic date-shifting capabilities to support changing deadlines.
- **Leads CRM**: Track inbound sourcing lead details.
- **Gemini AI Integration**: Accesses Gemini 2.5 Flash to automatically write marketing scripts matching specific campaign directives, with options to create or update content items.

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18.0.0 or higher recommended)
- [PostgreSQL](https://www.postgresql.org/) (v14 or higher recommended)

### 1. Installation

From the project root directory, install all Node dependencies:

```bash
npm install
```

### 2. Database Schema Setup

The project uses **SQLite** for instant, local development. 
- The schema and tables are automatically configured inside `sisaas.db` in the root workspace folder upon starting the server.
- No manual imports or database server installations are necessary!

### 3. Environment Variables Configuration

Copy `.env.example` to a new file named `.env`:

```bash
cp .env.example .env
```

Open `.env` and fill in your details:
- Provide your Gemini API key (`GEMINI_API_KEY`) from [Google AI Studio](https://aistudio.google.com/).


### 4. Running the Server

Start in development mode (with hot reloading via Nodemon):
```bash
npm run dev
```

Start in production mode:
```bash
npm start
```

---

## API Reference & Testing Guide

Once running, the backend exposes the following API routes. You can test these using `curl` or Postman.

### 1. Health & Database Connectivity Check

Verify if your server and database connection are operational:
```bash
curl -X GET http://localhost:3000/health
```

---

### 2. Team Management Routes (Users)

#### List Team Members
- **URL**: `GET /api/users`
- **Response**: List of all users in the system.
- **Test Command**:
  ```bash
  curl -X GET http://localhost:3000/api/users
  ```

#### Add a New Team Member
- **URL**: `POST /api/users`
- **Headers**: `Content-Type: application/json`
- **Body Options**: `name` (string), `email` (string), `role` (enum: `'Admin' | 'Editor' | 'Developer' | 'SEO'`)
- **Test Command**:
  ```bash
  curl -X POST http://localhost:3000/api/users \
    -H "Content-Type: application/json" \
    -d '{"name": "Alice Miller", "email": "alice@agency.com", "role": "SEO"}'
  ```

#### Delete a Team Member
- **URL**: `DELETE /api/users/:id`
- **Param**: `:id` (UUID format, e.g. from the list/add routes)
- **Test Command**:
  ```bash
  curl -X DELETE http://localhost:3000/api/users/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d
  ```

---

### 3. Operations & Task Shifting Routes (Tasks)

#### List Tasks
- **URL**: `GET /api/tasks`
- **Query Params (Optional)**: `status` (`'Pending' | 'In Progress' | 'Completed'`), `assigned_to` (User UUID)
- **Test Command**:
  ```bash
  curl -X GET http://localhost:3000/api/tasks
  ```

#### Create a Task
- **URL**: `POST /api/tasks`
- **Headers**: `Content-Type: application/json`
- **Body**: `task_name` (string, required), `due_date` (YYYY-MM-DD, required), `description` (string), `status` (string, optional), `assigned_to` (UUID, optional)
- **Test Command**:
  ```bash
  curl -X POST http://localhost:3000/api/tasks \
    -H "Content-Type: application/json" \
    -d '{"task_name": "Optimize SEO landing page metadata", "description": "Review top 5 service pages.", "due_date": "2026-07-10", "assigned_to": "ALICE_UUID_HERE"}'
  ```

#### Shift Task Due Dates (Dynamic Shift)
- **URL**: `POST /api/tasks/shift`
- **Headers**: `Content-Type: application/json`
- **Body Options**:
  - `days`: (integer, required) e.g., `3` to push forward, `-2` to pull back.
  - `taskId`: (integer, optional) shift a specific task.
  - `status`: (string, optional) shift only tasks matching this status.
  - `assignedTo`: (UUID, optional) shift tasks assigned to a specific person.
- **Note**: If no filters are provided, it automatically shifts only incomplete tasks (`Pending`, `In Progress`) by default.
- **Test Command**:
  ```bash
  # Shift all pending operations tasks forward by 5 days
  curl -X POST http://localhost:3000/api/tasks/shift \
    -H "Content-Type: application/json" \
    -d '{"days": 5, "status": "Pending"}'
  ```

#### Update a Specific Task
- **URL**: `PATCH /api/tasks/:id`
- **Headers**: `Content-Type: application/json`
- **Body**: `status` (string, optional), `due_date` (YYYY-MM-DD, optional), `assigned_to` (UUID, optional), `task_name` (string, optional), `description` (string, optional)
- **Test Command**:
  ```bash
  curl -X PATCH http://localhost:3000/api/tasks/1 \
    -H "Content-Type: application/json" \
    -d '{"status": "Completed"}'
  ```

---


### 4. Content Calendar & Gemini AI Routes

#### List Content Roadmap
- **URL**: `GET /api/content`
- **Query Params (Optional)**: `startDate` (YYYY-MM-DD), `endDate` (YYYY-MM-DD), `type` (enum)
- **Note**: Defaults to a 60-day window starting today.
- **Test Command**:
  ```bash
  curl -X GET http://localhost:3000/api/content
  ```

#### Add a Calendar Entry Manually
- **URL**: `POST /api/content`
- **Headers**: `Content-Type: application/json`
- **Body**: `type` (`'Video' | 'Blog' | 'Social Media' | 'Newsletter' | 'Ad Copy'`), `schedule_date` (YYYY-MM-DD), `script` (string, optional), `directives` (string, optional), `caption` (string, optional)
- **Test Command**:
  ```bash
  curl -X POST http://localhost:3000/api/content \
    -H "Content-Type: application/json" \
    -d '{"type": "Video", "schedule_date": "2026-07-15", "directives": "Focus on SaaS analytics dashboard features."}'
  ```

#### Generate Script via Gemini AI
- **URL**: `POST /api/content/generate-script`
- **Headers**: `Content-Type: application/json`
- **Body Options**:
  - `prompt`: (string, required) Directions for script content.
  - `directives`: (string, optional) Style, tone, or branding guidelines.
  - **Option 1: Save directly to an existing item**: Pass `contentId` (integer).
  - **Option 2: Create a new calendar item**: Pass `createItem: true`, `type` and `schedule_date`.
  - **Option 3: Get output directly**: Omit `contentId` and `createItem` to just return the generated text.
- **Test Command (Get script directly)**:
  ```bash
  curl -X POST http://localhost:3000/api/content/generate-script \
    -H "Content-Type: application/json" \
    -d '{"prompt": "Write a 30s TikTok script introducing our CRM", "directives": "Keep it fast-paced, high energy, with sound effect cues."}'
  ```
- **Test Command (Create content item with AI Script)**:
  ```bash
  curl -X POST http://localhost:3000/api/content/generate-script \
    -H "Content-Type: application/json" \
    -d '{"prompt": "Write an SEO optimization blog script outline", "directives": "Professional tone, bullet points", "createItem": true, "type": "Blog", "schedule_date": "2026-08-01"}'
  ```

---

### 5. Leads CRM Routes

#### List CRM Leads
- **URL**: `GET /api/leads`
- **Query Params (Optional)**: `status` (`'New' | 'Contacted' | 'Qualified' | 'Lost'`)
- **Test Command**:
  ```bash
  curl -X GET http://localhost:3000/api/leads
  ```

#### Add a Lead
- **URL**: `POST /api/leads`
- **Headers**: `Content-Type: application/json`
- **Body**: `name` (required), `email` (required), `phone` (optional), `company` (optional), `status` (optional), `details` (optional)
- **Test Command**:
  ```bash
  curl -X POST http://localhost:3000/api/leads \
    -H "Content-Type: application/json" \
    -d '{"name": "John Doe", "email": "john@enterprise.com", "company": "Acme Corp", "details": "Interested in agency management onboarding plan.", "status": "New"}'
  ```
