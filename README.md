# Hotel Offer Orchestrator

A Node.js and TypeScript service that aggregates hotel offers from multiple suppliers, selects the lowest-priced offer for each hotel, and caches the results in Redis.

The application uses **Temporal** to orchestrate supplier requests and make the aggregation workflow durable and retryable.

## Features

- Fetch hotel offers from Supplier A and Supplier B concurrently.
- Deduplicate hotels by hotel name.
- Keep the cheapest offer when multiple suppliers return the same hotel.
- Retain hotels that are available from only one supplier.
- Cache aggregated results in Redis.
- Filter cached results by minimum and maximum price using a Redis Sorted Set.
- Use Temporal workflows and activities to coordinate supplier requests and cache updates.
- Run the API, worker, Redis, PostgreSQL, Temporal Server, and Temporal UI with Docker Compose.

## Technology stack

- Node.js 24
- TypeScript
- Express
- Temporal
- Redis
- PostgreSQL
- Docker and Docker Compose
- Pino / pino-http logging

## Architecture overview

```text
                         Client
                           |
                           v
                     Express API
                           |
                  Check Redis cache
                     /         \
                  Hit           Miss
                   |              |
             Return cached       Start Temporal
                results           Workflow
                                    |
                         +----------+----------+
                         |                     |
                         v                     v
                    Supplier A             Supplier B
                         |                     |
                         +----------+----------+
                                    |
                                    v
                           Compare and deduplicate
                           Keep cheapest per hotel
                                    |
                                    v
                              Redis cache
                                    |
                                    v
                              Return results
```

### Main components

| Component | Responsibility |
|---|---|
| API | Exposes hotel search and health endpoints |
| Temporal Client | Starts workflows from the API |
| Temporal Server | Persists workflow execution state and coordinates tasks |
| Temporal Worker | Executes workflow and activity code |
| Workflow | Coordinates supplier fetching, comparison, and caching |
| Activities | Perform external HTTP requests and Redis operations |
| Redis | Stores cached hotel results and price-indexed entries |
| PostgreSQL | Stores Temporal persistence data |
| Supplier A / B | Mock supplier endpoints served by the API |

The application uses Redis for hotel-search caching. PostgreSQL is used by the Temporal deployment for Temporal's internal persistence; it is not the hotel data store.

## Prerequisites

For local development:

- Node.js 24
- npm
- Redis
- Temporal CLI / a running Temporal Server

For Docker deployment:

- Docker
- Docker Compose plugin

## Getting started locally

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd hotel-offer-orchestrator
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create a local `.env` file:

```env
PORT=3000
NODE_ENV=development
LOG_LEVEL=info

REDIS_URL=redis://localhost:6379

TEMPORAL_ADDRESS=localhost:7233
TEMPORAL_NAMESPACE=default
TEMPORAL_TASK_QUEUE=hotel-offer-queue

SUPPLIER_A_BASE_URL=http://localhost:3000/supplierA
SUPPLIER_B_BASE_URL=http://localhost:3000/supplierB

SUPPLIER_TIMEOUT_MS=3000
CACHE_TTL_SECONDS=300
DEGRADED_CACHE_TTL_SECONDS=15
MOCK_LATENCY_MS=100

SUPPLIER_A_DOWN=false
SUPPLIER_B_DOWN=false
ENABLE_ADMIN_ENDPOINTS=true
```

Adjust variable names or defaults if your current application configuration differs. Do not commit `.env` or production secrets to source control.

### 4. Start Redis

If Redis is installed locally:

```bash
redis-server
```

Verify that it is responding:

```bash
redis-cli ping
```

Expected output:

```text
PONG
```

### 5. Start Temporal

In a separate terminal:

```bash
temporal server start-dev
```

The local Temporal Server uses:

- gRPC: `localhost:7233`
- Web UI: `http://localhost:8233`
- Namespace: `default`

### 6. Start the API

In another terminal:

```bash
npm run dev
```

The API should be available at:

```text
http://localhost:3000
```

### 7. Start the Temporal Worker

In another terminal:

```bash
npm run worker:dev
```

The worker must use the same Temporal address, namespace, and task queue as the API.

> If your `package.json` uses different development script names, use the scripts defined there. The production TypeScript build should be available through `npm run build`.

## Run with Docker Compose

Docker Compose starts the application and its infrastructure services.

### 1. Build and start the services

From the project root:

```bash
docker compose up -d --build
```

### 2. Check service status

```bash
docker compose ps
```

Wait until the API, Redis, and PostgreSQL health checks pass and the Temporal Server and Worker have started.

### 3. Follow logs

All services:

```bash
docker compose logs -f
```

API:

```bash
docker compose logs -f api
```

Worker:

```bash
docker compose logs -f worker
```

Temporal:

```bash
docker compose logs -f temporal
```

### 4. Access the services

| Service | Local address |
|---|---|
| Hotel API | `http://localhost:3000` |
| Temporal UI (Compose) | `http://localhost:8080` |
| Temporal gRPC | `localhost:7233` |
| Redis | `localhost:6379` |

The Docker Compose network uses service names for container-to-container communication. For example, the Worker connects to Redis at `redis:6379` and Temporal at `temporal:7233`. Supplier base URLs should point to the API service, such as `http://api:3000/supplierA` and `http://api:3000/supplierB`.

The local `.env` URLs using `localhost` are for running services directly on your machine. They should not be used by another container to reach the API container.

### 5. Stop the services

```bash
docker compose down
```

To also remove the Temporal PostgreSQL volume and its persisted data:

```bash
docker compose down -v
```

**Warning:** `-v` deletes the named volumes, including the Temporal PostgreSQL data.

## API endpoints

### Main hotel search

```http
GET /api/hotels?city=delhi
```

Returns the aggregated hotel offers for the requested city.

Example response:

```json
[
  {
    "name": "Holtin",
    "price": 5340,
    "supplier": "Supplier B",
    "commissionPct": 20
  },
  {
    "name": "Radison",
    "price": 5900,
    "supplier": "Supplier A",
    "commissionPct": 13
  },
  {
    "name": "Taj Palace",
    "price": 12000,
    "supplier": "Supplier A",
    "commissionPct": 15
  },
  {
    "name": "The Leela",
    "price": 15000,
    "supplier": "Supplier B",
    "commissionPct": 18
  }
]
```

The example illustrates the expected aggregation behavior: Holtin is selected from Supplier B because its offer is cheaper; Radison is selected from Supplier A; hotels returned by only one supplier remain in the result.

### Filter by price

```http
GET /api/hotels?city=delhi&minPrice=5000&maxPrice=10000
```

Returns hotels whose prices fall within the requested range.

Example response:

```json
[
  {
    "name": "Holtin",
    "price": 5340,
    "supplier": "Supplier B",
    "commissionPct": 20
  },
  {
    "name": "Radison",
    "price": 5900,
    "supplier": "Supplier A",
    "commissionPct": 13
  }
]
```

Both price parameters are optional. The API should reject a request where `minPrice` is greater than `maxPrice`.

### Supplier endpoints

These mock supplier endpoints are exposed by the API:

```http
GET /supplierA/hotels?city=delhi
GET /supplierB/hotels?city=delhi
```

### Health endpoint

```http
GET /health
```

The health endpoint checks the supplier dependencies according to the application's health-check implementation.

## Caching behavior

- The aggregated hotel list is cached by city.
- Redis stores hotel entries in a Sorted Set, using the hotel price as the score.
- A cache hit allows the API to return results without starting another aggregation workflow.
- A cache miss starts the Temporal workflow, which fetches supplier offers, compares them, and stores the resulting data in Redis.
- Price filtering can use Redis score ranges instead of fetching and sorting all supplier results again.
- Cache expiration is controlled by the configured cache TTL values.

Example Redis checks:

```bash
redis-cli
```

Check the Delhi cache key:

```redis
EXISTS hotels:delhi
```

Inspect cached entries and their price scores:

```redis
ZRANGE hotels:delhi 0 -1 WITHSCORES
```

The exact Redis key format and any additional cache-marker keys should match the implementation.

## Temporal workflow

The API starts the hotel-offer workflow when a cache miss occurs.

At a high level, the workflow:

1. Schedules the Supplier A and Supplier B fetch activities.
2. Waits for the supplier results.
3. Compares offers by hotel name.
4. Selects the lowest-priced offer for each duplicate hotel.
5. Retains hotels that appear in only one supplier's response.
6. Schedules the Redis activity to cache the final result.
7. Returns the aggregated offers to the API.

External HTTP calls and Redis writes are performed in activities. Workflow code should remain deterministic so Temporal can replay it safely.

Open the Temporal UI to inspect workflow executions:

```text
http://localhost:8080
```

For the local Temporal development server, the UI is typically:

```text
http://localhost:8233
```

## Configuration reference

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port used by the API |
| `NODE_ENV` | Runtime environment |
| `LOG_LEVEL` | Application log level |
| `REDIS_URL` | Redis connection URL |
| `TEMPORAL_ADDRESS` | Temporal Server address |
| `TEMPORAL_NAMESPACE` | Temporal namespace |
| `TEMPORAL_TASK_QUEUE` | Task queue shared by API and Worker |
| `SUPPLIER_A_BASE_URL` | Supplier A base URL |
| `SUPPLIER_B_BASE_URL` | Supplier B base URL |
| `SUPPLIER_TIMEOUT_MS` | Supplier request timeout, if used by the implementation |
| `CACHE_TTL_SECONDS` | Normal cache TTL |
| `DEGRADED_CACHE_TTL_SECONDS` | TTL for degraded results, if supported |
| `MOCK_LATENCY_MS` | Artificial delay in mock supplier responses |
| `SUPPLIER_A_DOWN` | Mock control for simulating Supplier A failure, if enabled |
| `SUPPLIER_B_DOWN` | Mock control for simulating Supplier B failure, if enabled |
| `ENABLE_ADMIN_ENDPOINTS` | Enables or disables admin endpoints, if implemented |

The API and Worker must use the same Temporal namespace and task queue. In Docker, use Docker service DNS names for dependencies; locally, use `localhost`.

## Build and production deployment

### Build the TypeScript application

```bash
npm ci
npm run build
```

The build should generate JavaScript output in `dist/`.

### Build the Docker image

```bash
docker build -t hotel-offer-orchestrator:latest .
```

### Deploy with Docker Compose

For a Compose-based deployment:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f api worker
```

Before deploying to a production environment:

- Use a production-specific environment configuration and a secret manager for credentials.
- Do not expose Redis or PostgreSQL publicly unless access is restricted and required.
- Use strong credentials and secure network boundaries for infrastructure services.
- Pin and regularly update container image versions.
- Configure persistent storage, backups, and recovery for Temporal's PostgreSQL database.
- Configure Redis persistence only if the application's cache-recovery requirements call for it.
- Add resource limits, monitoring, alerting, and centralized log collection.
- Configure TLS and an appropriate reverse proxy or load balancer for public API traffic.
- Review Temporal's production deployment guidance before using the development-oriented `auto-setup` container in production.

The included Compose setup is intended for local development and integration testing unless it has been hardened for your production environment.

## Troubleshooting

### API cannot connect to Redis

Check that Redis is running and that `REDIS_URL` points to the correct address.

- Local process: `redis://localhost:6379`
- Docker container: `redis://redis:6379`

### API cannot connect to Temporal

Check that Temporal Server is running and that `TEMPORAL_ADDRESS` is correct.

- Local process: `localhost:7233`
- Docker container: `temporal:7233`

### Workflow remains pending

Check that the Worker is running and polling the same task queue used by the API. Verify `TEMPORAL_TASK_QUEUE` in both services.

### Supplier requests fail in Docker

Check the supplier base URLs. From the Worker container, the API is reached through the Compose service name, for example:

```text
http://api:3000/supplierA
http://api:3000/supplierB
```

Do not use `http://localhost:3000` inside the Worker container to reach the API container. In that context, `localhost` refers to the Worker container itself.

### Redis cache is empty

Check the API and Worker logs for workflow or activity failures. Then inspect the cache key:

```bash
docker compose exec redis redis-cli EXISTS hotels:delhi
docker compose exec redis redis-cli ZRANGE hotels:delhi 0 -1 WITHSCORES
```

## Useful commands

```bash
# Start all services
docker compose up -d --build

# Show service status
docker compose ps

# Follow API logs
docker compose logs -f api

# Follow Worker logs
docker compose logs -f worker

# Open a shell in Redis
docker compose exec redis redis-cli

# Stop services
docker compose down

# Rebuild and restart
docker compose up -d --build
```

## Assignment requirements checklist

This section maps the original Hotel Offer Orchestrator assignment to the implementation. Mark an item as verified only after running the corresponding test in the current environment.

### Functional requirements

| Assignment requirement | Implementation / verification |
|---|---|
| `GET /api/hotels?city=delhi` | Implemented; tested with the Delhi supplier fixtures. |
| Call Supplier A and Supplier B in parallel using Temporal | Implemented with two supplier Activities scheduled concurrently by the workflow. |
| Deduplicate hotels by name | Implemented in the comparison logic. |
| Choose the cheaper offer when both suppliers return the same hotel | Implemented; Delhi results confirmed the lower-priced offer is selected. |
| Keep hotels returned by only one supplier | Implemented; unique supplier offers appear in the final result. |
| Return the final deduplicated list to the client | Implemented; response uses the assignment's hotel offer fields. |
| Save the deduplicated list in Redis | Implemented; Redis Sorted Set contents were inspected. |
| Filter by `minPrice` and `maxPrice` inside Redis | Implemented using Redis Sorted Set price scores; verify both bounds against the running Docker deployment before submission. |

### Mock supplier APIs

| Assignment requirement | Implementation / verification |
|---|---|
| `GET /supplierA/hotels` | Implemented as a mock endpoint. |
| `GET /supplierB/hotels` | Implemented as a mock endpoint. |
| Static or controlled mock JSON responses | Implemented with mock hotel fixtures. |
| Overlapping hotel names for comparison | Implemented; Delhi fixtures contain overlapping hotels. |
| City-based supplier results | Implemented. |

### DevOps and submission

| Assignment requirement | Implementation / verification |
|---|---|
| Dockerfile | Present; multi-stage Node.js build. |
| Docker Compose deployment | Present; API, Worker, Redis, PostgreSQL, Temporal Server, and Temporal UI have been started successfully. |
| GitHub repository containing source code | Add/confirm the final repository URL before submission. |
| README with setup and deployment steps | This document. Review commands and environment variables against the final `package.json` and Compose configuration. |
| Postman collection JSON | Include the collection in the repository and verify it covers the scenarios below. |

### Optional bonus requirements

| Assignment requirement | Implementation / verification |
|---|---|
| `/health` reports Supplier A health | Endpoint exists; verify the response reports Supplier A independently. |
| `/health` reports Supplier B health | Endpoint exists; verify the response reports Supplier B independently. |
| Logging in Activities | Pino logging added; successful supplier request logs were observed. |
| Logging in Workflows | Temporal workflow logging added; verify logs after rebuilding and running the latest Worker. |
| Error handling | Supplier failures are propagated from Activities and handled by the workflow; Redis cache failure is handled so supplier results can still be returned. Run the failure scenarios below before submission. |

### Recommended Postman test scenarios

- [ ] Valid city with overlapping results: `GET /api/hotels?city=delhi`.
- [ ] City with no results: `GET /api/hotels?city=mumbai`.
- [ ] Price range: `GET /api/hotels?city=delhi&minPrice=5000&maxPrice=10000`.
- [ ] Minimum price only and maximum price only.
- [ ] Invalid range where `minPrice` is greater than `maxPrice`.
- [ ] Supplier A unavailable while Supplier B remains available (optional in the assignment, useful for error-handling verification).
- [ ] Supplier B unavailable while Supplier A remains available.
- [ ] Both suppliers unavailable.
- [ ] Redis unavailable, confirming the intended degraded response behavior.
- [ ] Health endpoint reports both supplier statuses.

### Price refresh behavior

The assignment does not require real-time supplier price synchronization, supplier price-change notifications, or scheduled refreshes. The application uses the configured cache TTL; after cached data expires, a subsequent cache miss can trigger a new supplier aggregation workflow. A supplier price change may therefore remain unseen until the cache expires or is invalidated.

## License

Add the license applicable to this repository.
