# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Project Overview

**Rox** is a lightweight ActivityPub server & client designed to be:

- **Lighter and faster** than existing Misskey instances
- **Infrastructure agnostic** - runs on traditional VPS (Docker) or edge environments
- **Misskey API compatible** for seamless migration of existing users

**Component Names:**
- Backend: **Hono Rox**
- Frontend: **Waku Rox**

## Technology Stack

| Category | Technology | Purpose |
|----------|-----------|---------|
| Runtime | Bun | Fast JavaScript runtime, package manager, and test runner |
| Language | TypeScript | Type safety and development efficiency |
| Backend Framework | Hono | Ultra-lightweight, web standards-compliant framework |
| Frontend Framework | Waku | React Server Components (RSC) native support |
| State Management | Jotai | Atomic state management with minimal re-renders |
| UI Components | React Aria Components | Accessible, headless UI components |
| Styling | Tailwind CSS | Utility-first CSS |
| Internationalization | Lingui | Readable, automated i18n |
| ORM | Drizzle ORM | TypeScript-first, lightweight ORM |
| Queue | Dragonfly / BullMQ | Async job processing for ActivityPub delivery |
| Code Quality | oxc | Rust-based linting and formatting |

## Development Commands

```bash
# Development
bun run dev              # Both backend and frontend
bun run dev:backend      # Backend only
bun run dev:frontend     # Frontend only

# Build & Start
bun run build            # Production build
bun run start            # Start production server

# Testing
bun test                 # All tests
bun run test:unit        # Unit tests
bun run test:integration # Integration tests
bun run test:backend     # Backend tests

# Database
bun run db:generate      # Generate migrations
bun run db:migrate       # Run migrations
bun run db:studio        # Open Drizzle Studio

# Code Quality
bun run typecheck        # Type checking
bun run lint             # Linting
bun run format           # Format code

# i18n
bun run lingui:extract   # Extract translation strings
bun run lingui:compile   # Compile translations
```

## Environment Configuration

```ini
# Database
DB_TYPE=postgres
DATABASE_URL=<connection-string>

# Storage
STORAGE_TYPE=local|s3

# S3 (when STORAGE_TYPE=s3)
S3_ENDPOINT=<endpoint-url>
S3_BUCKET_NAME=<bucket>
S3_ACCESS_KEY=<key>
S3_SECRET_KEY=<secret>
S3_REGION=<region>

# Application
PORT=3000
NODE_ENV=development|production
URL=<public-url>
ENABLE_REGISTRATION=true|false
SESSION_EXPIRY_DAYS=30

# Charts / time-series statistics (optional)
CHARTS_ENABLED=true|false                # default false
CHARTS_BACKEND=auto|postgres|timescale   # default auto (detects TimescaleDB)
```

## Supported Infrastructure

**Databases (DB_TYPE):**
- PostgreSQL (default/recommended)
- MySQL / MariaDB (planned)
- SQLite (planned)

**Storage (STORAGE_TYPE):**
- `local`: Local filesystem (development)
- `s3`: S3-compatible storage (AWS S3, Cloudflare R2, MinIO)

## Non-Functional Requirements

**Security:**
- Strict HTTP Signatures validation for federated requests
- ORM usage prevents SQL injection
- React/Waku default escaping prevents XSS

**Performance:**
- SSR/RSC for fast First Contentful Paint
- Optional WebP conversion for images
- Database query optimization per implementation

**Extensibility:**
- Core logic loosely coupled for future plugin system
- Interface-driven design enables swapping implementations

## Detailed Guidelines

For detailed guidelines, see `.claude/rules/`:

| File | Contents |
|------|----------|
| `tsdoc.md` | TSDoc documentation standards |
| `react-aria.md` | React Aria Components usage |
| `architecture.md` | Core architecture patterns |
| `release.md` | Release versioning procedure |
| `devcontainer.md` | DevContainer setup |
| `mcp-servers.md` | MCP server usage |
| `discord-logger.md` | Discord conversation logging |

## Development Workflow

See `.claude/workflows/github-workflow.md` for the complete issue-driven development and release workflow.

## Historical Documentation

- `docs/implementation/` - Phase-by-phase implementation records
- `docs/implementation/archive/` - Completed task summaries
- `docs/project/v1.md` - Original specification (Japanese)
- `docs/project/v1.en.md` - Original specification (English)

## チーム開発（taskboard + Agent Teams）

- 人間とAIが共有するタスクボードがMCPサーバー `taskboard` として接続されている。ボードのツールを呼ぶときは `as` に自分の名前（リードは "lead"、メンバーはチームメイト名）を入れる。
- チーム内の作業分担は Agent Teams の共有タスクリスト（TaskCreate / TaskUpdate）で行う。hooks でボードに反映されるのは、タスクの作成（メンバーが作ったものはそのメンバーの担当・doing になる）と完了（done）だけ。レビュー待ち・PR の URL・担当の付け替えは `board_update_task` で自分で書く。
- 人間や別セッションが起票したタスク・バグはボードにある。手が空くと hooks が自動で次のボードのタスクを割り当てる。
- 各メンバーは必ず自分の git worktree（`../wt-<名前>`）で作業し、1タスク1PRにする。
- 人間の判断が必要なときは推測せず `board_ask_human` を使い、回答を待たずに別の作業へ移る。回答は `board_read_messages` で届く。答えがないと先に進めないときは `wait_minutes` を付けて、その場で回答を待つ。
- マージは人間が行う（許可がボードに書かれた場合を除く）。
- hooks はボードに届かなくても何も言わずに終わる（Claude を止めないため）。作ったタスクや完了がボードに出ていなければ、`board_list_tasks` で確かめ、足りないものを `board_create_task` / `board_update_task` で直す。続くようなら、ボードが動いているか（`curl -s ${TASKBOARD_URL:-http://127.0.0.1:4747}/api/projects`）と、`.claude/taskboard.json` の project・`.mcp.json` の URL が同じ slug かを人間に伝える。
