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
)

const serviceName = "learning-api"

type healthResponse struct {
	Status    string `json:"status"`
	Service   string `json:"service"`
	RequestID string `json:"requestId,omitempty"`
}

type category struct {
	Code  string `json:"code"`
	Name  string `json:"name"`
	Scope string `json:"scope"`
}

type categoryListResponse struct {
	Items []category `json:"items"`
}

var categories = []category{
	{Code: "B", Name: "Samochód osobowy", Scope: "theory-and-practice"},
	{Code: "C", Name: "Samochód ciężarowy", Scope: "theory-and-practice"},
	{Code: "C+E", Name: "Zespół pojazdów", Scope: "practical-preparation"},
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
	return routesWithOptions(contentPackagesDirectory(), previewToken())
}

func routesWithContentDirectory(contentDirectory string) http.Handler {
	return routesWithOptions(contentDirectory, "")
}

func routesWithOptions(contentDirectory, contentPreviewToken string) http.Handler {
	mux := http.NewServeMux()
	writeHealth := func(status string) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			if r.Method != http.MethodGet {
				w.Header().Set("Allow", http.MethodGet)
				writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
				return
			}
			_ = json.NewEncoder(w).Encode(healthResponse{Status: status, Service: serviceName, RequestID: w.Header().Get("X-Request-ID")})
		}
	}
	mux.HandleFunc("/healthz", writeHealth("ok"))
	mux.HandleFunc("/readyz", writeHealth("ready"))
	mux.HandleFunc("/api/v1/categories", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", http.MethodGet)
			writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Method not allowed")
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		_ = json.NewEncoder(w).Encode(categoryListResponse{Items: categories})
	})
	mux.HandleFunc("/api/v1/materials", materialsHandler(contentDirectory))
	if contentPreviewToken != "" {
		mux.HandleFunc("/api/v1/review/materials", previewHandler(contentDirectory, contentPreviewToken))
	}
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusNotFound, "NOT_FOUND", "Route not found")
	})
	return requestID(observe(mux))
}

func main() {
	address := os.Getenv("LEARNING_API_ADDR")
	if address == "" {
		address = ":8081"
	}
	server := &http.Server{
		Addr:              address,
		Handler:           routes(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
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
