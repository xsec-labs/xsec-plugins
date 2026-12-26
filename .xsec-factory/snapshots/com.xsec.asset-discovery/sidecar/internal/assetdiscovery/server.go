// Package assetdiscovery is the Go port of the asset-discovery MCP sidecar (formerly
// crates/xsec-asset-discovery-mcp). It serves MCP over stdio and exposes exactly one tool set per process:
// candidate normalization when no provider is selected, one provider query (hunter or fofa), or, with --pool,
// the asset-pool tools that call back into the Desktop Host. Provider credentials come from the environment and
// are never returned to the caller.
package assetdiscovery

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/xsec-labs/xsec-plugin-asset-discovery/sidecar/internal/mcpsdk"
)

// Version is the sidecar version reported in the MCP initialize result. It follows the plugin's own
// version (com.xsec.asset-discovery), not the app version.
const Version = "2.3.0"

const serverName = "xsec-asset-discovery-mcp"

// Provider names the one tool set a process is started for. ProviderNone runs candidate normalization;
// ProviderPool is not a data provider but the Host-backed asset-pool tools.
type Provider string

const (
	ProviderNone   Provider = ""
	ProviderHunter Provider = "hunter"
	ProviderFofa   Provider = "fofa"
	ProviderPool   Provider = "pool"
)

// Name is the provider label used in logs and results; "normalize" when no provider is selected.
func (p Provider) Name() string {
	if p == ProviderNone {
		return "normalize"
	}
	return string(p)
}

// ParseProvider accepts hunter or fofa, ignoring case and surrounding space.
func ParseProvider(value string) (Provider, error) {
	switch normalized := Provider(toLowerTrim(value)); normalized {
	case ProviderHunter, ProviderFofa:
		return normalized, nil
	default:
		return ProviderNone, errors.New("provider must be hunter or fofa")
	}
}

// ParseArgs reads the packaged sidecar command line: no arguments, --pool, or exactly --provider <hunter|fofa>.
func ParseArgs(args []string) (Provider, error) {
	if len(args) == 0 {
		return ProviderNone, nil
	}
	if args[0] == "--pool" {
		if len(args) > 1 {
			return ProviderNone, errors.New("asset-discovery MCP received unexpected arguments")
		}
		return ProviderPool, nil
	}
	if args[0] != "--provider" {
		return ProviderNone, errors.New("asset-discovery MCP accepts only --pool or --provider <hunter|fofa>")
	}
	if len(args) < 2 {
		return ProviderNone, errors.New("--provider requires hunter or fofa")
	}
	if len(args) > 2 {
		return ProviderNone, errors.New("asset-discovery MCP received unexpected arguments")
	}
	return ParseProvider(args[1])
}

// NewServer builds the MCP server with the tool set for provider. host is used only by ProviderPool.
func NewServer(provider Provider, host *HostClient) *mcpsdk.StdioServer {
	server := mcpsdk.NewStdioServer(&mcpsdk.Implementation{Name: serverName, Version: Version}, nil)
	for _, tool := range toolDescriptors(provider) {
		server.AddTool(tool, handleCall(provider, host))
	}
	return server
}

func handleCall(provider Provider, host *HostClient) mcpsdk.StdioToolHandler {
	return func(ctx context.Context, request *mcpsdk.CallToolRequest) (*mcpsdk.CallToolResult, error) {
		if provider == ProviderPool {
			raw, err := poolCall(ctx, host, request)
			if err != nil {
				return toolError(err.Error()), nil
			}
			return &mcpsdk.CallToolResult{Content: []mcpsdk.Content{&mcpsdk.TextContent{Text: string(raw)}}}, nil
		}
		payload, err := execute(ctx, provider, request.Params.Name, request.Params.Arguments)
		if err != nil {
			return toolError(err.Error()), nil
		}
		return toolResult(payload)
	}
}

func execute(ctx context.Context, provider Provider, name string, arguments json.RawMessage) (any, error) {
	switch {
	case name == "asset_candidates_normalize" && provider == ProviderNone:
		return normalizeTool(arguments)
	case name == "asset_hunter_query" && provider == ProviderHunter:
		return providerQueryTool(ctx, arguments, ProviderHunter)
	case name == "asset_fofa_query" && provider == ProviderFofa:
		return providerQueryTool(ctx, arguments, ProviderFofa)
	default:
		return nil, fmt.Errorf("unknown asset-discovery MCP tool: %s", name)
	}
}

type normalizeInput struct {
	Candidates *[]candidateInput `json:"candidates"`
}

func normalizeTool(arguments json.RawMessage) (any, error) {
	var input normalizeInput
	if err := decodeArguments(arguments, &input); err != nil {
		return nil, err
	}
	if input.Candidates == nil {
		return nil, errors.New("invalid asset-discovery arguments: missing field `candidates`")
	}
	for _, candidate := range *input.Candidates {
		if candidate.Value == nil {
			return nil, errors.New("invalid asset-discovery arguments: missing field `value`")
		}
	}
	return normalizeCandidates(*input.Candidates)
}

type providerQueryInput struct {
	Scope *string `json:"scope"`
	Limit *int    `json:"limit"`
}

// providerQueryResult is ProviderQueryResult, camelCase on the wire.
type providerQueryResult struct {
	Provider string                `json:"provider"`
	Scope    string                `json:"scope"`
	Items    []normalizedCandidate `json:"items"`
	Rejected []rejectedCandidate   `json:"rejected"`
}

func providerQueryTool(ctx context.Context, arguments json.RawMessage, kind Provider) (any, error) {
	var input providerQueryInput
	if err := decodeArguments(arguments, &input); err != nil {
		return nil, err
	}
	if input.Scope == nil {
		return nil, errors.New("invalid asset-discovery arguments: missing field `scope`")
	}
	client, err := providerFromEnvironment(kind)
	if err != nil {
		return nil, err
	}
	limit, err := queryLimit(input.Limit)
	if err != nil {
		return nil, err
	}
	records, err := client.query(ctx, *input.Scope, limit)
	if err != nil {
		return nil, err
	}
	normalized := providerCandidates(string(kind), records)
	return providerQueryResult{
		Provider: string(kind),
		Scope:    *input.Scope,
		Items:    normalized.Items,
		Rejected: normalized.Rejected,
	}, nil
}

// decodeArguments decodes a tool call's arguments object, rejecting unknown fields like deny_unknown_fields.
func decodeArguments(arguments json.RawMessage, target any) error {
	raw := arguments
	if len(bytes.TrimSpace(raw)) == 0 {
		raw = json.RawMessage(`{}`)
	}
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		return fmt.Errorf("invalid asset-discovery arguments: %v", err)
	}
	return nil
}

func toolResult(payload any) (*mcpsdk.CallToolResult, error) {
	text, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("serialize asset response: %w", err)
	}
	return &mcpsdk.CallToolResult{Content: []mcpsdk.Content{&mcpsdk.TextContent{Text: string(text)}}}, nil
}

func toolError(message string) *mcpsdk.CallToolResult {
	text, _ := json.Marshal(map[string]string{"error": message})
	return &mcpsdk.CallToolResult{
		Content: []mcpsdk.Content{&mcpsdk.TextContent{Text: string(text)}},
		IsError: true,
	}
}
