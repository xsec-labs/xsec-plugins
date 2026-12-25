package assetdiscovery

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/mcpsdk"
	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/pkg/hostsdk"
)

func TestParseArgsAcceptsPoolAlone(t *testing.T) {
	if p, err := ParseArgs([]string{"--pool"}); err != nil || p != ProviderPool {
		t.Fatalf("--pool = %q, %v", p, err)
	}
	if _, err := ParseArgs([]string{"--pool", "--provider", "hunter"}); err == nil {
		t.Fatal("--pool with extra arguments accepted")
	}
}

func TestPoolDescriptorsListNineToolsWithHints(t *testing.T) {
	tools := toolDescriptors(ProviderPool)
	if len(tools) != 9 {
		t.Fatalf("tools = %d, want 9", len(tools))
	}
	readOnly := map[string]bool{
		"asset_discovery_runs_list": true, "asset_discovery_run_get": true, "asset_discovery_assets_list": true, "asset_discovery_projects_list": true,
	}
	destructive := map[string]bool{"asset_discovery_run_delete": true, "asset_discovery_assets_delete": true}
	for _, tool := range tools {
		if !strings.HasPrefix(tool.Name, "asset_discovery_") {
			t.Errorf("tool %q lacks the asset_discovery_ prefix", tool.Name)
		}
		if tool.Annotations == nil || tool.Annotations.ReadOnlyHint != readOnly[tool.Name] {
			t.Errorf("%s: readOnlyHint = %+v", tool.Name, tool.Annotations)
		}
		if !readOnly[tool.Name] && (tool.Annotations.DestructiveHint == nil || *tool.Annotations.DestructiveHint != destructive[tool.Name]) {
			t.Errorf("%s: destructiveHint = %+v", tool.Name, tool.Annotations.DestructiveHint)
		}
		var schema map[string]any
		if err := json.Unmarshal(tool.InputSchema.(json.RawMessage), &schema); err != nil {
			t.Errorf("%s: schema is not JSON: %v", tool.Name, err)
		} else if schema["additionalProperties"] != false {
			t.Errorf("%s: schema accepts unknown properties", tool.Name)
		}
		if _, ok := poolMethod(tool.Name); !ok {
			t.Errorf("%s has no host method", tool.Name)
		}
	}
	if _, ok := poolMethod("asset_hunter_query"); ok {
		t.Error("a provider tool resolved to a pool host method")
	}
}

// host 是记录请求的假宿主：返回固定 result 或 error。
type recordedCall struct {
	auth   string
	method string
	params json.RawMessage
}

func fakeHost(t *testing.T, response string, record *recordedCall) *HostClient {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		var req struct {
			Method string          `json:"method"`
			Params json.RawMessage `json:"params"`
		}
		if err := json.Unmarshal(body, &req); err != nil {
			t.Error(err)
		}
		*record = recordedCall{auth: r.Header.Get("Authorization"), method: req.Method, params: req.Params}
		_, _ = io.WriteString(w, response)
	}))
	t.Cleanup(srv.Close)
	host, err := NewHostClient(srv.URL + hostsdk.HostRPCPath)
	if err != nil {
		t.Fatalf("NewHostClient: %v", err)
	}
	return host
}

func poolRequest(name, arguments string, meta map[string]any) *mcpsdk.CallToolRequest {
	request := &mcpsdk.CallToolRequest{}
	request.Params = &sdk.CallToolParamsRaw{Name: name, Arguments: json.RawMessage(arguments), Meta: meta}
	return request
}

func TestPoolCallForwardsToTheHostMethodWithTheHandle(t *testing.T) {
	var got recordedCall
	host := fakeHost(t, `{"jsonrpc":"2.0","id":1,"result":{"runs":[],"total":0}}`, &got)
	raw, err := poolCall(context.Background(), host, poolRequest("asset_discovery_runs_list", `{"status":"done"}`, map[string]any{contextHandleMetaKey: "handle-1"}))
	if err != nil {
		t.Fatal(err)
	}
	if got.method != "xsec.asset-discovery.agent.runs_list" || got.auth != "Bearer handle-1" || string(got.params) != `{"status":"done"}` {
		t.Fatalf("host saw %+v", got)
	}
	if string(raw) != `{"runs":[],"total":0}` {
		t.Fatalf("result = %s", raw)
	}
}

func TestPoolCallRefusesWithoutAHandleAndForUnknownTools(t *testing.T) {
	var got recordedCall
	host := fakeHost(t, `{"jsonrpc":"2.0","id":1,"result":{}}`, &got)
	if _, err := poolCall(context.Background(), host, poolRequest("asset_discovery_runs_list", `{}`, nil)); err == nil || !strings.Contains(err.Error(), "context handle") {
		t.Fatalf("no handle: err = %v", err)
	}
	meta := map[string]any{contextHandleMetaKey: "h"}
	if _, err := poolCall(context.Background(), host, poolRequest("asset_hunter_query", `{}`, meta)); err == nil || !strings.Contains(err.Error(), "unknown asset-discovery MCP tool") {
		t.Fatalf("provider tool: err = %v", err)
	}
	if _, err := poolCall(context.Background(), nil, poolRequest("asset_discovery_runs_list", `{}`, meta)); err == nil {
		t.Fatal("a pool call without a host client succeeded")
	}
	if got.method != "" {
		t.Fatalf("the host was called: %+v", got)
	}
}

func TestPoolCallSurfacesHostErrors(t *testing.T) {
	var got recordedCall
	host := fakeHost(t, `{"jsonrpc":"2.0","id":1,"error":{"code":-32000,"message":"资产发现任务不存在"}}`, &got)
	_, err := poolCall(context.Background(), host, poolRequest("asset_discovery_run_get", `{"runId":"x"}`, map[string]any{contextHandleMetaKey: "h"}))
	if err == nil || err.Error() != "资产发现任务不存在" {
		t.Fatalf("err = %v", err)
	}
	if got.params == nil || string(got.params) != `{"runId":"x"}` {
		t.Fatalf("params = %s", got.params)
	}
}

func TestNewHostClientOnlyAcceptsTheLoopbackRoute(t *testing.T) {
	if _, err := NewHostClient("http://127.0.0.1:4321/plugin-host-rpc"); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{"", "https://example.com/plugin-host-rpc", "http://127.0.0.1:4321/other", "http://localhost:4321/plugin-host-rpc"} {
		if _, err := NewHostClient(bad); err == nil {
			t.Errorf("endpoint %q accepted", bad)
		}
	}
}

func TestPoolServerOverMCPListsToolsAndRelaysACall(t *testing.T) {
	ctx := context.Background()
	var got recordedCall
	host := fakeHost(t, `{"jsonrpc":"2.0","id":1,"result":{"projects":[],"total":0}}`, &got)
	clientTransport, serverTransport := sdk.NewInMemoryTransports()
	serverSession, err := NewServer(ProviderPool, host).Connect(ctx, serverTransport, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer serverSession.Close()
	session, err := sdk.NewClient(&sdk.Implementation{Name: "test", Version: "1"}, nil).Connect(ctx, clientTransport, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer session.Close()
	listed, err := session.ListTools(ctx, nil)
	if err != nil || len(listed.Tools) != 9 {
		t.Fatalf("tools = %d, err = %v", len(listed.Tools), err)
	}
	params := &sdk.CallToolParams{Name: "asset_discovery_projects_list", Arguments: map[string]any{}}
	params.Meta = sdk.Meta{contextHandleMetaKey: "handle-2"}
	result, err := session.CallTool(ctx, params)
	if err != nil || result.IsError {
		t.Fatalf("result = %+v, err = %v", result, err)
	}
	if got.auth != "Bearer handle-2" || got.method != "xsec.asset-discovery.agent.projects_list" {
		t.Fatalf("host saw %+v", got)
	}
	if text := result.Content[0].(*sdk.TextContent).Text; text != `{"projects":[],"total":0}` {
		t.Fatalf("text = %s", text)
	}
}

func TestDestructiveDescriptionsStateTheirReach(t *testing.T) {
	text := map[string]string{}
	for _, tool := range toolDescriptors(ProviderPool) {
		text[tool.Name] = tool.Description
	}
	if d := text["asset_discovery_run_delete"]; !strings.Contains(d, "every asset that run collected") || !strings.Contains(d, "Irreversible") {
		t.Errorf("run_delete does not say it deletes the run's pool assets: %q", d)
	}
	if d := text["asset_discovery_assets_delete"]; !strings.Contains(d, "not how many existed") {
		t.Errorf("assets_delete does not say what its count means: %q", d)
	}
}
