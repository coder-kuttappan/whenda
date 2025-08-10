# Focus Queue Timer Application

## Overview

Focus Queue Timer is a minimalist productivity application that combines task management with time tracking. Users can create tasks with specific durations, queue them up, and work through them sequentially with an integrated timer system. The app features a clean, mobile-first interface with audio feedback and smooth transitions between tasks. Built as a single-page application, it focuses on helping users maintain focus through structured time blocks.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript for type safety and modern React patterns
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: Custom React hooks with localStorage persistence for offline functionality
- **UI Framework**: Radix UI primitives with shadcn/ui components for accessible, customizable interface elements
- **Styling**: Tailwind CSS with CSS variables for consistent theming and responsive design
- **Build Tool**: Vite for fast development and optimized production builds

### Backend Architecture
- **Server**: Express.js with TypeScript for API endpoints and static file serving
- **Development Integration**: Vite middleware for hot module replacement in development
- **Storage Interface**: Abstracted storage layer with in-memory implementation (ready for database integration)
- **Request Logging**: Built-in request logging middleware for API monitoring

### Data Storage Solutions
- **Client Storage**: localStorage for task persistence and offline capability
- **Server Storage**: In-memory storage with interface designed for easy database migration
- **Schema Validation**: Zod schemas for runtime type checking and data validation
- **Database Ready**: Drizzle ORM configuration prepared for PostgreSQL integration

### Core Features
- **Timer System**: Custom timer hook with pause/resume, extend functionality, and completion callbacks
- **Task Management**: CRUD operations for tasks with duration parsing from natural language input
- **Audio Feedback**: Web Audio API integration for completion sounds and user feedback
- **Progressive Enhancement**: Works offline with localStorage, ready for server synchronization

### External Dependencies
- **UI Components**: Comprehensive Radix UI ecosystem for accessible components
- **Styling**: Tailwind CSS with PostCSS for utility-first styling
- **Development**: Replit-specific plugins for enhanced development experience
- **Database**: Neon serverless PostgreSQL configured but not yet integrated
- **Type Safety**: TypeScript throughout the stack with strict configuration
- **Form Handling**: React Hook Form with Zod resolvers for type-safe form validation