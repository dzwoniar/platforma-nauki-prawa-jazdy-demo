package main

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/dzwoniar/platforma-nauki-prawa-jazdy/services/identity-progress-api/internal/progress"
	"github.com/go-jose/go-jose/v4"
	"github.com/go-jose/go-jose/v4/jwt"
	"github.com/jackc/pgx/v5/pgxpool"
)

type staticVerifier map[string]string // token -> account

func (v staticVerifier) Verify(_ context.Context, token string) (string, error) {
	if account, ok := v[token]; ok {
		return account, nil
	}
	return "", errUnauthenticated
}

// memoryStore mirrors the real store's contract for handler tests; the PostgreSQL store has
// its own integration tests in internal/progress.
type memoryStore struct {
	events map[string]map[string]progress.Event
}

func newMemoryStore() *memoryStore {
	return &memoryStore{events: map[string]map[string]progress.Event{}}
}

func (s *memoryStore) Import(_ context.Context, account string, events []progress.Event) (progress.ImportResult, error) {
	for _, event := range events {
		if err := progress.Validate(event, time.Now()); err != nil {
			return progress.ImportResult{}, err
		}
	}
	result := progress.ImportResult{Received: len(events)}
	if s.events[account] == nil {
		s.events[account] = map[string]progress.Event{}
	}
	for _, event := range events {
		if _, exists := s.events[account][event.EventID]; !exists {
			s.events[account][event.EventID] = event
			result.Imported++
		}
	}
	result.Skipped = result.Received - result.Imported
	return result, nil
}

func (s *memoryStore) List(_ context.Context, account string) ([]progress.Event, error) {
	var events []progress.Event
	for _, event := range s.events[account] {
		events = append(events, event)
	}
	return events, nil
}

func (s *memoryStore) DeleteAll(_ context.Context, account string) (int64, error) {
	deleted := int64(len(s.events[account]))
	delete(s.events, account)
	return deleted, nil
}

const importBody = `{"events":[{"eventId":"11111111-1111-4111-8111-111111111111","occurredAt":"2026-12-01T10:00:00Z","activityType":"answer","materialId":"m-1","correct":false},{"eventId":"22222222-2222-4222-8222-222222222222","occurredAt":"2026-12-01T10:01:00Z","activityType":"did-not-understand","materialId":"m-1"}]}`

func call(t *testing.T, handler http.Handler, method, path, token, body string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	for key, value := range headers {
		request.Header.Set(key, value)
	}
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, request)
	return recorder
}

var importKey = map[string]string{"Idempotency-Key": "import-key-000000001"}

func TestProgressEndpointsRequireConfigurationAndAuthentication(t *testing.T) {
	unconfigured := routes(dependencies{})
	if code := call(t, unconfigured, http.MethodGet, "/api/v1/progress-events", "t", "", nil).Code; code != http.StatusServiceUnavailable {
		t.Fatalf("unconfigured status = %d, want 503", code)
	}
	handler := routes(dependencies{store: newMemoryStore(), verifier: staticVerifier{"good": "acct-1"}})
	for _, token := range []string{"", "forged"} {
		recorder := call(t, handler, http.MethodPost, "/api/v1/progress-events/import", token, importBody, importKey)
		if recorder.Code != http.StatusUnauthorized || recorder.Header().Get("WWW-Authenticate") == "" {
			t.Fatalf("token %q: status = %d, want 401 with WWW-Authenticate", token, recorder.Code)
		}
	}
}

func TestImportIsIdempotentExportedPerAccountAndDeletable(t *testing.T) {
	store := newMemoryStore()
	handler := routes(dependencies{store: store, verifier: staticVerifier{"a": "acct-a", "b": "acct-b"}})

	if code := call(t, handler, http.MethodPost, "/api/v1/progress-events/import", "a", importBody, nil).Code; code != http.StatusBadRequest {
		t.Fatalf("missing idempotency key status = %d, want 400", code)
	}
	for attempt, want := range []progress.ImportResult{{Received: 2, Imported: 2}, {Received: 2, Skipped: 2}} {
		recorder := call(t, handler, http.MethodPost, "/api/v1/progress-events/import", "a", importBody, importKey)
		var got progress.ImportResult
		if recorder.Code != http.StatusOK || json.Unmarshal(recorder.Body.Bytes(), &got) != nil || got != want {
			t.Fatalf("attempt %d: %d %s, want %+v", attempt, recorder.Code, recorder.Body.String(), want)
		}
	}

	var export struct {
		Version int              `json:"version"`
		Events  []progress.Event `json:"events"`
	}
	recorder := call(t, handler, http.MethodGet, "/api/v1/progress-events", "b", "", nil)
	if json.Unmarshal(recorder.Body.Bytes(), &export) != nil || len(export.Events) != 0 {
		t.Fatalf("account b sees account a history: %s", recorder.Body.String())
	}
	recorder = call(t, handler, http.MethodGet, "/api/v1/progress-events", "a", "", nil)
	if json.Unmarshal(recorder.Body.Bytes(), &export) != nil || export.Version != 1 || len(export.Events) != 2 {
		t.Fatalf("export = %s", recorder.Body.String())
	}
	if !strings.Contains(recorder.Header().Get("Content-Disposition"), "attachment") || recorder.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("export headers = %v", recorder.Header())
	}

	recorder = call(t, handler, http.MethodDelete, "/api/v1/progress-events", "a", "", nil)
	if recorder.Code != http.StatusOK || strings.TrimSpace(recorder.Body.String()) != `{"deleted":2}` {
		t.Fatalf("delete = %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestImportRejectsInvalidPayloads(t *testing.T) {
	handler := routes(dependencies{store: newMemoryStore(), verifier: staticVerifier{"a": "acct-a"}})
	for name, body := range map[string]string{
		"not json":        "{",
		"missing events":  `{}`,
		"invalid event":   `{"events":[{"eventId":"nope","occurredAt":"2026-12-01T10:00:00Z","activityType":"answer","correct":true}]}`,
		"answer no score": `{"events":[{"eventId":"11111111-1111-4111-8111-111111111111","occurredAt":"2026-12-01T10:00:00Z","activityType":"answer"}]}`,
	} {
		if code := call(t, handler, http.MethodPost, "/api/v1/progress-events/import", "a", body, importKey).Code; code != http.StatusBadRequest {
			t.Errorf("%s: status = %d, want 400", name, code)
		}
	}
	if code := call(t, handler, http.MethodPut, "/api/v1/progress-events", "a", "", nil).Code; code != http.StatusMethodNotAllowed {
		t.Errorf("PUT status = %d, want 405", code)
	}
}

// A local OIDC issuer proves real signature, issuer, audience and expiry checks.
func TestOIDCVerifierAcceptsOnlyValidTokens(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	var issuer string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/.well-known/openid-configuration":
			fmt.Fprintf(w, `{"issuer":%q,"jwks_uri":%q,"authorization_endpoint":%q,"token_endpoint":%q,"id_token_signing_alg_values_supported":["RS256"]}`, issuer, issuer+"/keys", issuer+"/auth", issuer+"/token")
		case "/keys":
			_ = json.NewEncoder(w).Encode(jose.JSONWebKeySet{Keys: []jose.JSONWebKey{{Key: &key.PublicKey, KeyID: "k1", Algorithm: "RS256", Use: "sig"}}})
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()
	issuer = server.URL

	verifier, err := newOIDCVerifier(context.Background(), issuer, "progress-api")
	if err != nil {
		t.Fatal(err)
	}
	sign := func(signingKey *rsa.PrivateKey, claims jwt.Claims) string {
		signer, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: signingKey}, (&jose.SignerOptions{}).WithHeader("kid", "k1").WithType("JWT"))
		if err != nil {
			t.Fatal(err)
		}
		token, err := jwt.Signed(signer).Claims(claims).Serialize()
		if err != nil {
			t.Fatal(err)
		}
		return token
	}
	now := time.Now()
	valid := jwt.Claims{Issuer: issuer, Subject: "user-123", Audience: jwt.Audience{"progress-api"}, IssuedAt: jwt.NewNumericDate(now), Expiry: jwt.NewNumericDate(now.Add(time.Hour))}
	if account, err := verifier.Verify(context.Background(), sign(key, valid)); err != nil || account != "user-123" {
		t.Fatalf("valid token: %q %v", account, err)
	}

	otherKey, _ := rsa.GenerateKey(rand.Reader, 2048)
	expired := valid
	expired.Expiry = jwt.NewNumericDate(now.Add(-time.Minute))
	wrongAudience := valid
	wrongAudience.Audience = jwt.Audience{"another-app"}
	wrongIssuer := valid
	wrongIssuer.Issuer = "https://attacker.example"
	for name, token := range map[string]string{
		"forged signature": sign(otherKey, valid),
		"expired":          sign(key, expired),
		"wrong audience":   sign(key, wrongAudience),
		"wrong issuer":     sign(key, wrongIssuer),
		"garbage":          "not-a-jwt",
	} {
		if _, err := verifier.Verify(context.Background(), token); !errors.Is(err, errUnauthenticated) {
			t.Errorf("%s accepted", name)
		}
	}
}

// End to end against real PostgreSQL when TEST_DATABASE_URL is set (CI provides one).
func TestProgressEndpointsWithPostgres(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	pool, err := pgxpool.New(context.Background(), url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	if _, err := progress.Migrate(context.Background(), pool); err != nil {
		t.Fatal(err)
	}
	account := fmt.Sprintf("handler-test-%d", time.Now().UnixNano())
	handler := routes(dependencies{store: progress.NewStore(pool), verifier: staticVerifier{"t": account}})
	if code := call(t, handler, http.MethodPost, "/api/v1/progress-events/import", "t", importBody, importKey).Code; code != http.StatusOK {
		t.Fatalf("import status = %d", code)
	}
	recorder := call(t, handler, http.MethodDelete, "/api/v1/progress-events", "t", "", nil)
	if strings.TrimSpace(recorder.Body.String()) != `{"deleted":2}` {
		t.Fatalf("delete = %s", recorder.Body.String())
	}
}
