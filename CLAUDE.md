# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 🛠️ Common Development Commands

### Backend (Node.js/Express/TypeScript)
Located in `/backend`:
- `npm run dev` - Start development server with tsx watch
- `npm run build` - Compile TypeScript to JavaScript
- `npm run start` - Run the compiled backend

### Frontend (Next.js/React)
Located in `/frontend`:
- `npm run dev` - Start Next.js development server with Turbo
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint for code checking

### Scraper (Python/FastAPI)
Located in `/scraper`:
- Install dependencies: `pip install -r requirements.txt`
- Run the scraper service: `python app.py` (or use uvicorn directly)
- The scraper provides API endpoints for scraping hackathon details and crawling listing pages.

### General
- Environment variables are stored in `.env` (backend), `.env.local` (frontend), and `.env` (scraper).
- Supabase is used for database and authentication (see `/supabase` directory for migrations).

## 🏗️ High-Level Architecture

HackTrack is a full-stack application with three main components:

1. **Frontend**: A Next.js 14 application (`/frontend`) providing the user interface:
   - Pages: Landing, Discover, Authentication, Dashboard, Hackathon Workspace, Reminders, Notifications, Team Invites, Settings, Public Profile.
   - Uses React, Tailwind CSS, Framer Motion, and shadcn/ui components.
   - State management likely uses React hooks and context (investigate `/frontend/src` for details).
   - Integrates with Supabase for authentication and data fetching.

2. **Backend**: A Node.js/Express/TypeScript API (`/backend`) handling server-side logic:
   - RESTful API endpoints (likely in `/backend/src`).
   - Integrates with Supabase database and Groq AI API.
   - Includes configuration (`/backend/config`) and Supabase migration files.

3. **Scraper**: A Python/FastAPI service (`/scraper`) for extracting hackathon data from websites:
   - Uses Playwright for browser automation and JS rendering.
   - Provides endpoints to scrape individual hackathon pages and crawl listing pages from platforms like Devfolio, DevPost, and Unstop.
   - Extracts structured data (names, dates, prize pools, tracks, etc.) using text pattern matching.

### Data Flow
- The scraper services (both on-demand and scheduled crawls) populate the Supabase database with hackathon information.
- The frontend displays this data to users via API calls to the backend.
- Users can interact with hackathons (track, join teams, submit progress) which updates the database through the backend.
- AI features (idea generation) likely call the Groq API via the backend.

### Key Directories
- `/backend/src` - Main backend source code
- `/frontend/src` - Main frontend source code (components, pages, styles)
- `/scraper` - Scraper service with extraction logic
- `/supabase` - Database migrations and schema

## 📝 Notes
- The application uses Supabase for auth and database; ensure Supabase credentials are set in environment files.
- The scraper requires Playwright browsers; first-time setup may need `playwright install`.
- Linting is configured for the frontend via Next.js ESLint integration.
- TypeScript is used for both backend and frontend; ensure type definitions are up to date.