// Package hostsdk lets a plugin's sidecar call the XSEC Desktop Host.
//
// The Host starts the sidecar with the address of its loopback RPC endpoint in EndpointEnv, and puts a
// short-lived context handle into the _meta of every tools/call. The handle is the credential of that one
// call: read it with Handle, then pass it to Client.ResolveContext or Client.Call.
//
// The methods a sidecar can call, their parameters and results are listed in Desktop's
// docs/plugins/host-methods.md. Declare each method's permission in plugin.json.
package hostsdk

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

const (
	// EndpointEnv names the environment variable that holds the Host RPC endpoint.
	EndpointEnv = "XSEC_PLUGIN_HOST_RPC_ENDPOINT"
	// ContextHandleMetaKey is the _meta key of a tools/call that holds its context handle.
	ContextHandleMetaKey = "com.xsec.desktop/contextHandle"

	rpcPath          = "/plugin-host-rpc"
	maxResponseBytes = 4 << 20
)

// ErrNoHandle means a call arrived without a context handle, so the Host cannot tell who is calling.
var ErrNoHandle = errors.New("hostsdk: the call has no context handle")

// Error is a refusal or failure reported by the Host.
type Error struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Data    json.RawMessage `json:"data,omitempty"`
}

func (e *Error) Error() string { return fmt.Sprintf("host rpc error %d: %s", e.Code, e.Message) }

// Context is who is calling, as host.context.resolve reports it. Fields that do not apply are empty.
type Context struct {
	PluginID        string   `json:"pluginId"`
	ProjectID       string   `json:"projectId"`
	SessionID       string   `json:"sessionId"`
	AssignmentID    string   `json:"assignmentId"`
	LeaseGeneration int64    `json:"leaseGeneration"`
	Role            string   `json:"role"`
	SubagentID      string   `json:"subagentId"`
	NodeID          string   `json:"nodeId"`
	Scopes          []string `json:"scopes"`
	AllowedTools    []string `json:"allowedTools"`
	ArtifactSHA256  string   `json:"artifactSha256"`
	CapabilityHash  string   `json:"capabilityHash"`
}

// EndpointFromEnv returns the endpoint the Host passed to this process. ok is false when the process was not
// started by the Host.
func EndpointFromEnv() (endpoint string, ok bool) {
	value, ok := os.LookupEnv(EndpointEnv)
	return strings.TrimSpace(value), ok
}

// Handle returns the context handle in the _meta of a tools/call, or "".
func Handle(meta map[string]any) string {
	handle, _ := meta[ContextHandleMetaKey].(string)
	return strings.TrimSpace(handle)
}

// Client calls the Host. It is safe for concurrent use.
type Client struct {
	endpoint string
	http     *http.Client
	lastID   atomic.Int64
}

// New returns a client for endpoint, which must be the Host's own loopback route: the handles sent there are
// credentials. timeout bounds one call; a method that waits for the user needs a long one.
func New(endpoint string, timeout time.Duration) (*Client, error) {
	if !validEndpoint(endpoint) {
		return nil, fmt.Errorf("hostsdk: the Host RPC endpoint must be http://127.0.0.1:<port>%s", rpcPath)
	}
	if timeout <= 0 {
		return nil, errors.New("hostsdk: the timeout must be positive")
	}
	return &Client{endpoint: endpoint, http: &http.Client{
		Timeout:       timeout,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}, nil
}

func validEndpoint(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	const maxPort = 1<<16 - 1
	port, err := strconv.Atoi(u.Port())
	return err == nil && port > 0 && port <= maxPort && raw == "http://127.0.0.1:"+u.Port()+rpcPath
}

// ResolveContext returns who made the call that carried handle. With a tool name, the Host also checks that
// the caller may use that tool.
func (c *Client) ResolveContext(ctx context.Context, handle, tool string) (Context, error) {
	params := map[string]string{}
	if tool != "" {
		params["tool"] = tool
	}
	var out Context
	err := c.Call(ctx, handle, "host.context.resolve", params, &out)
	return out, err
}

// Call runs one Host method on behalf of the call that carried handle, and decodes the result into out.
// A *json.RawMessage keeps the result as it arrived; a nil out ignores it. When out is set, a missing or
// null result is an error. A refusal by the Host is an *Error.
func (c *Client) Call(ctx context.Context, handle, method string, params, out any) error {
	if strings.TrimSpace(handle) == "" {
		return ErrNoHandle
	}
	body, err := json.Marshal(map[string]any{
		"jsonrpc": "2.0", "id": c.lastID.Add(1), "method": method, "params": params,
	})
	if err != nil {
		return fmt.Errorf("hostsdk: encode the parameters of %s: %w", method, err)
	}
	result, err := c.post(ctx, handle, body)
	if err != nil {
		return fmt.Errorf("hostsdk: %s: %w", method, err)
	}
	if out == nil {
		return nil
	}
	if len(result) == 0 || string(result) == "null" {
		return fmt.Errorf("hostsdk: %s returned no result", method)
	}
	if err := json.Unmarshal(result, out); err != nil {
		return fmt.Errorf("hostsdk: decode the result of %s: %w", method, err)
	}
	return nil
}

func (c *Client) post(ctx context.Context, handle string, body []byte) (json.RawMessage, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(handle))
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, maxResponseBytes+1))
	if err != nil {
		return nil, err
	}
	if len(raw) > maxResponseBytes {
		return nil, fmt.Errorf("the response is larger than %d bytes", maxResponseBytes)
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(raw)))
	}
	var reply struct {
		Result json.RawMessage `json:"result"`
		Error  *Error          `json:"error"`
	}
	if err := json.Unmarshal(raw, &reply); err != nil {
		return nil, fmt.Errorf("the response is not JSON: %w", err)
	}
	if reply.Error != nil {
		return nil, reply.Error
	}
	return reply.Result, nil
}
