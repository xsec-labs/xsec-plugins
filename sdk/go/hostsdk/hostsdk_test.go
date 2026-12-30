package hostsdk

import (
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// hostWith starts a Host that answers every call with status and body, and returns a client for it. The
// client is built from the environment and the last request is written to got.
func hostWith(t *testing.T, status int, body string, got *http.Request, gotBody *string) *Client {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		*got, *gotBody = *r, string(raw)
		w.Header().Set("Location", "/elsewhere")
		w.WriteHeader(status)
		_, _ = io.WriteString(w, body)
	}))
	t.Cleanup(server.Close)
	t.Setenv(EndpointEnv, " "+server.URL+rpcPath+"\n")
	endpoint, ok := EndpointFromEnv()
	if !ok {
		t.Fatal("the endpoint in the environment was not found")
	}
	client, err := New(endpoint, time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	return client
}

func TestResolveContextSendsTheCallsHandle(t *testing.T) {
	var req http.Request
	var body string
	client := hostWith(t, http.StatusOK,
		`{"jsonrpc":"2.0","id":1,"result":{"projectId":"p1","role":"sub","allowedTools":["a_list"]}}`, &req, &body)
	handle := Handle(map[string]any{ContextHandleMetaKey: " h1 "})
	who, err := client.ResolveContext(t.Context(), handle, "a_list")
	if err != nil {
		t.Fatal(err)
	}
	if who.ProjectID != "p1" || who.Role != "sub" || len(who.AllowedTools) != 1 {
		t.Fatalf("context = %+v", who)
	}
	if req.Method != http.MethodPost || req.URL.Path != rpcPath || req.Header.Get("Authorization") != "Bearer h1" {
		t.Fatalf("request = %s %s %v", req.Method, req.URL, req.Header)
	}
	if want := `{"id":1,"jsonrpc":"2.0","method":"host.context.resolve","params":{"tool":"a_list"}}`; body != want {
		t.Fatalf("body = %s, want %s", body, want)
	}
}

func TestCallResults(t *testing.T) {
	for name, tc := range map[string]struct {
		status      int
		reply, want string // want is the raw result, or part of the error after "!"
	}{
		"result as it arrived": {http.StatusOK, `{"result":{"n": 1}}`, `{"n": 1}`},
		"null result":          {http.StatusOK, `{"result":null}`, "!no result"},
		"missing result":       {http.StatusOK, `{}`, "!no result"},
		"not JSON":             {http.StatusOK, `<html>`, "!not JSON"},
		"unauthorized":         {http.StatusUnauthorized, "bad handle\n", "!HTTP 401: bad handle"},
		"redirect":             {http.StatusFound, "", "!HTTP 302"},
		"too large":            {http.StatusOK, strings.Repeat(" ", maxResponseBytes+1), "!larger than"},
	} {
		t.Run(name, func(t *testing.T) {
			var req http.Request
			var body string
			client := hostWith(t, tc.status, tc.reply, &req, &body)
			var out json.RawMessage
			err := client.Call(t.Context(), "h", "host.x", nil, &out)
			if part, failed := strings.CutPrefix(tc.want, "!"); failed {
				if err == nil || !strings.Contains(err.Error(), part) {
					t.Fatalf("error = %v, want %q", err, part)
				}
			} else if err != nil || string(out) != tc.want {
				t.Fatalf("result = %s, %v", out, err)
			}
		})
	}
}

func TestCallReportsTheHostsError(t *testing.T) {
	var req http.Request
	var body string
	client := hostWith(t, http.StatusOK, `{"error":{"code":-32002,"message":"denied","data":{"reason":"R"}}}`, &req, &body)
	err := client.Call(t.Context(), "h", "host.x", nil, nil)
	var refused *Error
	if !errors.As(err, &refused) || refused.Code != -32002 || refused.Message != "denied" || string(refused.Data) != `{"reason":"R"}` {
		t.Fatalf("error = %v", err)
	}
	if err := client.Call(t.Context(), " ", "host.x", nil, nil); !errors.Is(err, ErrNoHandle) {
		t.Fatalf("call without a handle = %v", err)
	}
}

func TestNewAcceptsOnlyTheHostsRoute(t *testing.T) {
	if _, err := New("http://127.0.0.1:4711/plugin-host-rpc", time.Second); err != nil {
		t.Fatal(err)
	}
	for _, endpoint := range []string{
		"", "https://127.0.0.1:4711/plugin-host-rpc", "http://localhost:4711/plugin-host-rpc",
		"http://127.0.0.1/plugin-host-rpc", "http://127.0.0.1:0/plugin-host-rpc", "http://127.0.0.1:65536/plugin-host-rpc",
		"http://127.0.0.1:4711/", "http://127.0.0.1:4711/plugin-host-rpc?a=1", "http://127.0.0.1:4711/plugin-host-rpc#a",
		"http://user@127.0.0.1:4711/plugin-host-rpc", "http://example.com:4711/plugin-host-rpc",
	} {
		if _, err := New(endpoint, time.Second); err == nil {
			t.Errorf("accepted %q", endpoint)
		}
	}
}

func TestCallGivesUpWhenTheHostDoesNotAnswer(t *testing.T) {
	release := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { <-release }))
	t.Cleanup(server.Close)
	t.Cleanup(func() { close(release) })
	client, err := New(server.URL+rpcPath, 50*time.Millisecond)
	if err != nil {
		t.Fatal(err)
	}
	var netErr net.Error
	if err := client.Call(t.Context(), "h1", "host.config.get", nil, nil); !errors.As(err, &netErr) || !netErr.Timeout() {
		t.Fatalf("err = %v, want a timeout", err)
	}
}
