package main

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/coreos/go-oidc/v3/oidc"
)

// tokenVerifier turns a bearer token into the account ID (OIDC `sub`). Provider-neutral:
// any OIDC issuer works (ZITADEL per ADR-0005); tests use a local issuer.
type tokenVerifier interface {
	Verify(ctx context.Context, rawToken string) (accountID string, err error)
}

var errUnauthenticated = errors.New("unauthenticated")

type oidcVerifier struct{ verifier *oidc.IDTokenVerifier }

// newOIDCVerifier discovers the issuer's keys and checks signature, issuer, audience and
// expiry on every token. JWT access tokens must be enabled for the API client in the provider.
func newOIDCVerifier(ctx context.Context, issuer, audience string) (*oidcVerifier, error) {
	provider, err := oidc.NewProvider(ctx, issuer)
	if err != nil {
		return nil, err
	}
	return &oidcVerifier{verifier: provider.Verifier(&oidc.Config{ClientID: audience})}, nil
}

func (v *oidcVerifier) Verify(ctx context.Context, rawToken string) (string, error) {
	token, err := v.verifier.Verify(ctx, rawToken)
	if err != nil || token.Subject == "" {
		return "", errUnauthenticated
	}
	return token.Subject, nil
}

func bearerToken(r *http.Request) (string, bool) {
	scheme, token, found := strings.Cut(r.Header.Get("Authorization"), " ")
	if !found || !strings.EqualFold(scheme, "Bearer") || strings.TrimSpace(token) == "" {
		return "", false
	}
	return strings.TrimSpace(token), true
}
