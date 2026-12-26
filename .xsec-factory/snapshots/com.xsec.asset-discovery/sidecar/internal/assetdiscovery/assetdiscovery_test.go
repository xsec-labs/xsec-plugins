package assetdiscovery

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
)

func TestNormalizeDedupesAndKeepsRejected(t *testing.T) {
	value := func(v string) *string { return &v }
	result, err := normalizeCandidates([]candidateInput{
		{Value: value("https://example.com/")},
		{Value: value("https://example.com")},
		{Value: value("not valid !!!")},
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Items) != 1 || result.Items[0].NormalizedValue != "https://example.com/" {
		t.Fatalf("items = %+v", result.Items)
	}
	if len(result.Rejected) != 1 || result.Rejected[0].Index != 2 {
		t.Fatalf("rejected = %+v", result.Rejected)
	}
}

func TestNormalizeRejectsEmptyBatch(t *testing.T) {
	if _, err := normalizeCandidates(nil); err == nil {
		t.Fatal("empty batch must fail as a whole")
	}
}

func TestProviderWithNoUsableHitsReturnsEmptyArrays(t *testing.T) {
	// The candidate tool rejects an empty batch, but a provider query with no hits is an ordinary answer.
	cases := map[string][]any{
		"no records":       nil,
		"no usable fields": []any{map[string]any{"unrelated": "value"}},
	}
	for name, records := range cases {
		result := providerCandidates("hunter", records)
		if result.Items == nil || result.Rejected == nil || len(result.Items) != 0 || len(result.Rejected) != 0 {
			t.Fatalf("%s: result = %+v; want empty arrays", name, result)
		}
	}
}

func TestProviderQueryOnlyBuildsAuthorizedScopeForms(t *testing.T) {
	got, err := providerQuery(ProviderHunter, "*.Example.com")
	if err != nil || got != `domain.suffix="example.com"` {
		t.Fatalf("hunter wildcard = %q, %v", got, err)
	}
	if _, err := providerQuery(ProviderFofa, "10.0.0.0/8"); err == nil {
		t.Fatal("CIDR scope must be rejected")
	}
}

func TestProviderRequestUsesHTTPAndKeepsKeyOutOfResults(t *testing.T) {
	const key = "loopback-key"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("api-key") != key {
			http.Error(w, "bad key", http.StatusUnauthorized)
			return
		}
		query, err := base64.URLEncoding.DecodeString(r.URL.Query().Get("search"))
		if err != nil || string(query) != `domain.suffix="example.com"` {
			http.Error(w, "bad search", http.StatusBadRequest)
			return
		}
		_, _ = w.Write([]byte(`{"code":200,"data":{"arr":[{"url":"https://api.example.com/"}]}}`))
	}))
	defer server.Close()

	base, err := url.Parse(server.URL)
	if err != nil {
		t.Fatal(err)
	}
	client := newProviderClient(ProviderHunter, base, key)
	records, err := client.query(context.Background(), "*.example.com", 10)
	if err != nil {
		t.Fatal(err)
	}
	result := providerCandidates("hunter", records)
	payload, _ := json.Marshal(providerQueryResult{Provider: "hunter", Scope: "*.example.com", Items: result.Items, Rejected: result.Rejected})
	if strings.Contains(string(payload), key) || len(result.Items) != 1 {
		t.Fatalf("unexpected result %s", payload)
	}
}

func TestParseArgs(t *testing.T) {
	if p, err := ParseArgs(nil); err != nil || p != ProviderNone {
		t.Fatalf("no args = %q, %v", p, err)
	}
	if p, err := ParseArgs([]string{"--provider", " FOFA "}); err != nil || p != ProviderFofa {
		t.Fatalf("fofa = %q, %v", p, err)
	}
	for _, args := range [][]string{{"--other"}, {"--provider"}, {"--provider", "shodan"}, {"--provider", "hunter", "x"}} {
		if _, err := ParseArgs(args); err == nil {
			t.Fatalf("%v must be rejected", args)
		}
	}
}

func TestMCPServerListsAndNormalizesOverStdioProtocol(t *testing.T) {
	ctx := context.Background()
	clientTransport, serverTransport := sdk.NewInMemoryTransports()
	server := NewServer(ProviderNone, nil)
	serverSession, err := server.Connect(ctx, serverTransport, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer serverSession.Close()
	client := sdk.NewClient(&sdk.Implementation{Name: "test", Version: "1"}, nil)
	session, err := client.Connect(ctx, clientTransport, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer session.Close()

	tools, err := session.ListTools(ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(tools.Tools) != 1 || tools.Tools[0].Name != "asset_candidates_normalize" {
		t.Fatalf("tools = %+v", tools.Tools)
	}
	result, err := session.CallTool(ctx, &sdk.CallToolParams{
		Name:      "asset_candidates_normalize",
		Arguments: map[string]any{"candidates": []map[string]any{{"value": "https://example.com"}}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if result.IsError {
		t.Fatalf("unexpected tool error: %+v", result.Content)
	}
	text := result.Content[0].(*sdk.TextContent).Text
	if !strings.Contains(text, `"normalizedValue":"https://example.com/"`) {
		t.Fatalf("normalized payload = %s", text)
	}
}
