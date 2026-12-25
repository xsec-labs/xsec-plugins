package assetdiscovery

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/mcpsdk"
	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/pkg/hostsdk"
)

// The pool server (started with --pool) lets the Agent drive the asset-discovery workflow: read the pool, create
// and watch collection runs, import into a project, delete. It holds no data and no credentials. Every tool is a
// call into the Desktop Host's loopback /plugin-host-rpc route, authenticated with the per-call context handle the
// Host puts in the call's _meta; the Host runs the same runtime operations the plugin's UI runs.

const (
	// contextHandleMetaKey carries the opaque context handle in each tool call's _meta.
	contextHandleMetaKey = hostsdk.ContextHandleMetaKey
	hostMethodPrefix     = "xsec.asset-discovery.agent."
	poolToolPrefix       = "asset_discovery_"
	// hostRequestTimeout bounds one Host RPC, so a hung Host cannot block a tool call indefinitely. Starting a run
	// launches the collector Agent and can take a while.
	hostRequestTimeout = 60 * time.Second
)

// poolTool is one pool-server tool: its name suffix, description, input schema and hints.
type poolTool struct {
	suffix      string
	description string
	schema      string
	readOnly    bool
	destructive bool
}

const (
	idProp  = `{"type": "string", "minLength": 1, "maxLength": 128}`
	idsProp = `{"type": "array", "minItems": 1, "maxItems": 200, "items": ` + idProp + `}`
)

var poolTools = []poolTool{
	{
		suffix:      "runs_list",
		description: "List asset collection runs, newest first, with status, scope, collected count and failure reason. Optionally filter by status.",
		schema: `{"type": "object", "additionalProperties": false, "properties": {
  "status": {"type": "string", "enum": ["starting", "running", "done", "failed", "cancelled"]},
  "limit": {"type": "integer", "minimum": 1, "maximum": 100}}}`,
		readOnly: true,
	},
	{
		suffix:      "run_get",
		description: "Get one collection run's status and its latest log lines (live while it runs, from history after it ends).",
		schema: `{"type": "object", "additionalProperties": false, "required": ["runId"], "properties": {
  "runId": ` + idProp + `,
  "logLines": {"type": "integer", "minimum": 1, "maximum": 100}}}`,
		readOnly: true,
	},
	{
		suffix:      "assets_list",
		description: "Filter the discovered-asset pool: by run, provider, asset type, a host keyword or imported state. Paged, at most 100 per page.",
		schema: `{"type": "object", "additionalProperties": false, "properties": {
  "runId": ` + idProp + `,
  "provider": {"type": "string", "maxLength": 32},
  "assetType": {"type": "string", "maxLength": 64},
  "query": {"type": "string", "maxLength": 256},
  "importedOnly": {"type": "boolean"},
  "offset": {"type": "integer", "minimum": 0, "maximum": 1000000},
  "limit": {"type": "integer", "minimum": 1, "maximum": 100}}}`,
		readOnly: true,
	},
	{
		suffix: "run_start",
		description: "Create an asset collection run for one explicitly authorized scope. This launches a collector Agent that queries " +
			"the provider (Hunter or FOFA) with the user's credential and quota, and fills the asset pool. Returns the run id; " +
			"poll asset_discovery_run_get for progress.",
		schema: `{"type": "object", "additionalProperties": false, "required": ["provider", "scope"], "properties": {
  "provider": {"type": "string", "enum": ["hunter", "fofa"]},
  "scope": {"type": "string", "minLength": 1, "maxLength": 4096},
  "name": {"type": "string", "maxLength": 256}}}`,
	},
	{
		suffix:      "run_stop",
		description: "Stop a collection run that is starting or running.",
		schema:      `{"type": "object", "additionalProperties": false, "required": ["runId"], "properties": {"runId": ` + idProp + `}}`,
	},
	{
		suffix:      "projects_list",
		description: "List projects, as the target for importing discovered assets.",
		schema:      `{"type": "object", "additionalProperties": false, "properties": {}}`,
		readOnly:    true,
	},
	{
		suffix: "assets_import",
		description: "Import discovered assets from the pool into a project, which adds them to that project's assets. " +
			"Only import assets that are in the authorized scope.",
		schema: `{"type": "object", "additionalProperties": false, "required": ["assetIds", "projectId"], "properties": {
  "assetIds": ` + idsProp + `,
  "projectId": ` + idProp + `}}`,
	},
	{
		suffix: "run_delete",
		description: "Delete a finished collection run AND every asset that run collected into the asset pool (assets already " +
			"imported into a project are not affected). Irreversible: the pool entries cost provider quota to collect. List the run's " +
			"assets with asset_discovery_assets_list first and get the user's consent. A running run must be stopped first.",
		schema:      `{"type": "object", "additionalProperties": false, "required": ["runId"], "properties": {"runId": ` + idProp + `}}`,
		destructive: true,
	},
	{
		suffix: "assets_delete",
		description: "Delete the requested assets from the discovered-asset pool. Irreversible; assets already imported into a project stay " +
			"there. The result reports how many ids were requested, not how many existed.",
		schema:      `{"type": "object", "additionalProperties": false, "required": ["assetIds"], "properties": {"assetIds": ` + idsProp + `}}`,
		destructive: true,
	},
}

// poolDescriptors lists the pool server's tools, with MCP annotations that mark reads and irreversible deletes.
func poolDescriptors() []*mcpsdk.Tool {
	yes, no := true, false
	out := make([]*mcpsdk.Tool, 0, len(poolTools))
	for _, t := range poolTools {
		descriptor := tool(poolToolPrefix+t.suffix, t.description, t.schema)
		descriptor.Annotations = &mcpsdk.ToolAnnotations{ReadOnlyHint: t.readOnly, OpenWorldHint: &no}
		if !t.readOnly {
			descriptor.Annotations.DestructiveHint = &no
			if t.destructive {
				descriptor.Annotations.DestructiveHint = &yes
			}
		}
		out = append(out, descriptor)
	}
	return out
}

// poolMethod maps a pool tool name to its Host method; ok is false for any other name.
func poolMethod(name string) (string, bool) {
	suffix, found := strings.CutPrefix(name, poolToolPrefix)
	if !found || !slices.ContainsFunc(poolTools, func(t poolTool) bool { return t.suffix == suffix }) {
		return "", false
	}
	return hostMethodPrefix + suffix, true
}

// HostClient calls the Host through its loopback /plugin-host-rpc route using Host SDK v2.
// The bearer handle never leaves that route.
type HostClient struct {
	sdk *hostsdk.Client
}

// NewHostClient validates endpoint and returns a client for it.
func NewHostClient(endpoint string) (*HostClient, error) {
	if !hostsdk.ValidEndpoint(endpoint) {
		return nil, errors.New("asset-discovery Host RPC endpoint must be the local /plugin-host-rpc route")
	}
	client, err := hostsdk.New(hostsdk.Config{
		Endpoint: endpoint,
		Timeout:  hostRequestTimeout,
	})
	if err != nil {
		return nil, err
	}
	return &HostClient{sdk: client}, nil
}

// Call runs one Host method with handle and returns its result as it arrived. A missing or null result is an error.
func (c *HostClient) Call(ctx context.Context, handle, method string, params json.RawMessage) (json.RawMessage, error) {
	if strings.TrimSpace(handle) == "" {
		return nil, errors.New("asset-discovery MCP requires a context handle")
	}
	raw, err := c.sdk.CallWithToken(ctx, handle, method, params)
	if err != nil {
		var rpcErr *hostsdk.RPCError
		if errors.As(err, &rpcErr) {
			return nil, errors.New(rpcErr.Message)
		}
		return nil, fmt.Errorf("request asset-discovery Host RPC: %w", err)
	}
	if len(raw) == 0 || string(bytes.TrimSpace(raw)) == "null" {
		return nil, errors.New("asset-discovery Host RPC returned no result")
	}
	return raw, nil
}

// poolCall forwards one pool tool call to the Host. The Host validates the arguments and the allowlist.
func poolCall(ctx context.Context, host *HostClient, request *mcpsdk.CallToolRequest) (json.RawMessage, error) {
	if host == nil {
		return nil, errors.New("asset-discovery pool tools need the Desktop Host RPC endpoint")
	}
	method, ok := poolMethod(request.Params.Name)
	if !ok {
		return nil, fmt.Errorf("unknown asset-discovery MCP tool: %s", request.Params.Name)
	}
	handle, _ := request.Params.Meta[contextHandleMetaKey].(string)
	arguments := bytes.TrimSpace(request.Params.Arguments)
	if len(arguments) == 0 || string(arguments) == "null" {
		arguments = []byte(`{}`)
	}
	return host.Call(ctx, handle, method, arguments)
}
