package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"os/signal"
	"regexp"
	"strings"
	"syscall"
	"time"

	"github.com/dzwoniar/platforma-nauki-prawa-jazdy/services/identity-progress-api/internal/progress"
	"github.com/jackc/pgx/v5/pgxpool"
)

// readinessCheck reports whether dependencies needed to serve traffic are reachable.
// nil means the service has no dependencies configured and is always ready.
type readinessCheck func(context.Context) error

const serviceName = "identity-progress-api"

type healthResponse struct {
	Status    string `json:"status"`
	Service   string `json:"service"`
	RequestID string `json:"requestId,omitempty"`
}

type errorResponse struct {
	Error struct {
		Code      string `json:"code"`
		Message   string `json:"message"`
		RequestID string `json:"requestId"`
	} `json:"error"`
}

var validRequestID = regexp.MustCompile(`^[A-Za-z0-9._-]{1,64}$`)

func writeError(w http.ResponseWriter, status int, code, message string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	response := errorResponse{}
	response.Error.Code = code
	response.Error.Message = message
	response.Error.RequestID = w.Header().Get("X-Request-ID")
	_ = json.NewEncoder(w).Encode(response)
}

func requestID(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := strings.TrimSpace(r.Header.Get("X-Request-ID"))
		if !validRequestID.MatchString(id) {
			buffer := make([]byte, 16)
			if _, err := rand.Read(buffer); err != nil {
				http.Error(w, "request id unavailable", http.StatusInternalServerError)
				return
			}
			id = hex.EncodeToString(buffer)
		}
		w.Header().Set("X-Request-ID", id)
		next.ServeHTTP(w, r)
	})
}

// dependencies are optional: without a database or OIDC issuer the service still serves health
// checks, and account endpoints answer 503 instead of failing at startup.
type dependencies struct {
	ready    readinessCheck
	store    progressStore
	verifier tokenVerifier
}

func routes(deps dependencies) http.Handler {
	ready := deps.ready
	mux := http.NewServeMux()
	writeHealth := func(status string, check readinessCheck) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			if r.Method != http.MethodGet {
				w.Header().Set("Allow", http.MethodGet)
				writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
				return
			}
			if check != nil {
				ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
				defer cancel()
				if err := check(ctx); err != nil {
					logger.Warn("readiness check failed", "error", err.Error())
					writeError(w, http.StatusServiceUnavailable, "NOT_READY", "Service dependencies unavailable")
					return
				}
			}
			_ = json.NewEncoder(w).Encode(healthResponse{Status: status, Service: serviceName, RequestID: w.Header().Get("X-Request-ID")})
		}
	}
	mux.HandleFunc("/healthz", writeHealth("ok", nil))
	mux.HandleFunc("/readyz", writeHealth("ready", ready))
	progressAPI := progressHandlers{store: deps.store, verifier: deps.verifier}
	mux.HandleFunc("/api/v1/progress-events/import", progressAPI.importEvents)
	mux.HandleFunc("/api/v1/progress-events", progressAPI.events)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusNotFound, "NOT_FOUND", "Route not found")
	})
	return requestID(observe(mux))
}

func main() {
	address := os.Getenv("IDENTITY_PROGRESS_API_ADDR")
	if address == "" {
		address = ":8082"
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// DATABASE_URL is optional until account features ship; without it the service keeps the
	// stateless behaviour. With it, migrations run at startup and /readyz follows the database.
	var deps dependencies
	if databaseURL := os.Getenv("DATABASE_URL"); databaseURL != "" {
		pool, err := pgxpool.New(ctx, databaseURL)
		if err != nil {
			logger.Error("database config invalid", "error", err.Error())
			os.Exit(1)
		}
		defer pool.Close()
		migrateCtx, cancel := context.WithTimeout(ctx, time.Minute)
		applied, err := progress.Migrate(migrateCtx, pool)
		cancel()
		if err != nil {
			logger.Error("database migrations failed", "error", err.Error())
			os.Exit(1)
		}
		logger.Info("database migrations applied", "count", len(applied))
		deps.ready = pool.Ping
		deps.store = progress.NewStore(pool)
	}

	// OIDC_ISSUER/OIDC_AUDIENCE point at the identity provider (ZITADEL, ADR-0005). Without
	// them account endpoints stay disabled (503); health checks keep working.
	if issuer := os.Getenv("OIDC_ISSUER"); issuer != "" {
		audience := os.Getenv("OIDC_AUDIENCE")
		if audience == "" {
			logger.Error("OIDC_AUDIENCE is required when OIDC_ISSUER is set")
			os.Exit(1)
		}
		discoveryCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
		verifier, err := newOIDCVerifier(discoveryCtx, issuer, audience)
		cancel()
		if err != nil {
			logger.Error("OIDC discovery failed", "issuer", issuer, "error", err.Error())
			os.Exit(1)
		}
		deps.verifier = verifier
		logger.Info("OIDC verification enabled", "issuer", issuer)
	}

	server := &http.Server{
		Addr:              address,
		Handler:           routes(deps),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdownCtx)
	}()
	logger.Info("listening", "address", address)
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		logger.Error("server stopped", "error", err.Error())
		os.Exit(1)
	}
}
