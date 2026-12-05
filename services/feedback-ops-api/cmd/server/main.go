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

	"github.com/dzwoniar/platforma-nauki-prawa-jazdy/services/feedback-ops-api/internal/receipts"
	"github.com/jackc/pgx/v5/pgxpool"
)

const serviceName = "feedback-ops-api"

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

func routes() http.Handler {
	return routesWithFeedbackReceiver(newFeedbackReceiver())
}

func routesWithFeedbackReceiver(receiver *feedbackReceiver) http.Handler {
	return routesWithDependencies(receiver, nil)
}

// readinessCheck reports whether dependencies are reachable; nil means always ready.
type readinessCheck func(context.Context) error

func routesWithDependencies(receiver *feedbackReceiver, ready readinessCheck) http.Handler {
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
	mux.HandleFunc("/api/v1/feedback", receiver.submit)
	mux.HandleFunc("/api/v1/feedback/{feedbackId}", receiver.status)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusNotFound, "NOT_FOUND", "Route not found")
	})
	return requestID(observe(mux))
}

func main() {
	address := os.Getenv("FEEDBACK_OPS_API_ADDR")
	if address == "" {
		address = ":8083"
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// Without DATABASE_URL receipts stay in memory (lost on restart). With it, migrations run at
	// startup, receipts persist, /readyz follows the database and old receipts are pruned.
	receiver, ready := newFeedbackReceiver(), readinessCheck(nil)
	if databaseURL := os.Getenv("DATABASE_URL"); databaseURL != "" {
		pool, err := pgxpool.New(ctx, databaseURL)
		if err != nil {
			logger.Error("database config invalid", "error", err.Error())
			os.Exit(1)
		}
		defer pool.Close()
		applied, err := receipts.Migrate(ctx, pool)
		if err != nil {
			logger.Error("database migrations failed", "error", err.Error())
			os.Exit(1)
		}
		logger.Info("database migrations applied", "count", len(applied))
		store := receipts.NewStore(pool)
		receiver, ready = &feedbackReceiver{store: store}, store.Ping
		go pruneReceipts(ctx, store)
	}

	server := &http.Server{
		Addr:              address,
		Handler:           routesWithDependencies(receiver, ready),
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

// pruneReceipts removes expired receipts at startup and then every six hours until ctx ends.
func pruneReceipts(ctx context.Context, store *receipts.Store) {
	ticker := time.NewTicker(6 * time.Hour)
	defer ticker.Stop()
	for {
		if removed, err := store.Prune(ctx, time.Now()); err != nil {
			logger.Warn("receipt pruning failed", "error", err.Error())
		} else if removed > 0 {
			logger.Info("expired receipts pruned", "count", removed)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
